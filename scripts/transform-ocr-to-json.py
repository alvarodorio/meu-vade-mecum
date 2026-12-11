"""
transform-ocr-to-json.py
Fase 3 do pipeline: converte indice-remissivo-bruto.txt em JSON
para importação na extensão "Busca Rápida de Leis".

COMO USAR:
    python scripts/transform-ocr-to-json.py

O arquivo gerado (data/indice-remissivo.json) pode ser colado
diretamente no campo "Importar Dados da IA" na aba Gerenciar.
"""

import json
import re

import os

_BASE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
INPUT_FILE      = os.path.join(_BASE, 'indice-remissivo-bruto.txt')
OUTPUT_FILE     = os.path.join(_BASE, 'indice-remissivo.json')
OUTPUT_OAB_FILE = os.path.join(_BASE, 'indice-remissivo-oab.json')

ETIQUETA = "ÍNDICE CF/CP/CPP"

# ─────────────────────────────────────────────
# Mapeamento de expressões → sigla de lei
# ─────────────────────────────────────────────
# Siglas reconhecidas com ou sem "do/da" antes (", CPP", "art. 25 CP", "da CF").
# Nomes por extenso também. Vale a ÚLTIMA lei citada no trecho (a referência
# costuma terminar com a lei: "art. 94; 107, I ... da CF").
LAW_RULES = [
    (r'\bCód\.\s*Ética\s+(?:da\s+)?OAB\b',               'OAB'),
    (r'\bCódigo\s+de\s+Processo\s+Penal\b',              'CPP'),
    (r'\bCódigo\s+Penal\s+Militar\b',                    'CPM'),
    (r'\bCódigo\s+Penal\b(?!\s+Militar)',                'CP'),
    (r'\bConstituição(?:\s+Federal)?\b',                 'CF'),
    (r'\bCódigo\s+de\s+Trânsito(?:\s+Brasileiro)?\b',    'CTB'),
    (r'\bLei\s+de\s+Execução\s+Penal\b',                 'LEP'),
    (r'\bCódigo\s+de\s+Defesa\s+do\s+Consumidor\b', 'CDC'),
    (r'\bCDC\b',  'CDC'),
    (r'\bCPP\b',  'CPP'),
    (r'\bCPM\b',  'CPM'),
    (r'\bADCT\b', 'CF'),   # ADCT integra a CF
    (r'\bCF\b',   'CF'),
    (r'\bCTB\b',  'CTB'),
    (r'\bLEP\b',  'LEP'),
    (r'\bCP\b',   'CP'),
    (r'\bSTF\b',  'STF'),
    (r'\bSTJ\b',  'STJ'),
    (r'\bSTM\b',  'STM'),
    (r'\bTFR\b',  'TFR'),
    (r'\bTRF\b',  'TRF'),
    (r'\bOAB\b',  'OAB'),
]

EXTRAVAGANTE = r'\b(Lei\s+(?:n[º°o]\.?\s*)?[\d\.]+/\d+|LC\s+[\d\.]+(?:/\d+)?|Dec\.\s+[\d\.]+(?:/\d+)?)'


def identify_law(text):
    """Retorna a lei citada por último no trecho (ou None)."""
    best = None  # (posição, sigla)
    for pattern, law in LAW_RULES:
        for m in re.finditer(pattern, text):
            if best is None or m.start() > best[0]:
                best = (m.start(), law)
    for m in re.finditer(EXTRAVAGANTE, text):
        if best is None or m.start() > best[0]:
            sig = re.sub(r'\s+n[º°o]\.?\s*', ' ', m.group(1).strip())  # "Lei n° 9.099" → "Lei 9.099"
            best = (m.start(), sig)
    return best[1] if best else None


def extract_articles(text):
    """Retorna lista de artigos/súmulas extraídos do trecho de referência."""
    articles = []

    # Súmulas vinculantes: "SV 45", "SV 56"
    for m in re.finditer(r'\bSV\s+(\d+)', text):
        articles.append(f'SV {m.group(1)}')

    # Súmulas STF/STJ/TFR: "Súm. 442, 443, 582"
    for m in re.finditer(r'Súm\.\s*([\d,\s]+)', text):
        for n in re.findall(r'\d+', m.group(1)):
            articles.append(f'Súm. {n}')

    if articles:
        return articles

    ART = r'\d+(?:-[A-Z])?'  # ex: "28", "168-A", "337-B"

    # Faixa de artigos: "arts. 77 a 82" ou "arts. 337-A a 337-D"
    m = re.search(rf'arts?\.\s*({ART})\s+a\s+({ART})', text)
    if m:
        a1, a2 = m.group(1), m.group(2)
        if a1.isdigit() and a2.isdigit():
            start, end = int(a1), int(a2)
            if end - start <= 30:
                return [str(n) for n in range(start, end + 1)]
            return [f'{start}-{end}']
        return [f'{a1} a {a2}']  # faixa com letra: "337-A a 337-D"

    # Múltiplos artigos: "arts. 77, 78, 82" ou "arts. 313-A, 313-B"
    m = re.search(rf'arts?\.\s*((?:{ART},?\s*)+)', text)
    if m:
        nums = re.findall(ART, m.group(1))
        if nums:
            return nums

    # Artigo único: "art. 157" ou "art. 168-A"
    m = re.search(rf'art\.\s*({ART})', text)
    if m:
        return [m.group(1)]

    return []


def is_main_heading(line):
    """Retorna True se a linha for um cabeçalho de termo principal."""
    s = line.strip()
    if not s:
        return False
    if s.startswith('•'):
        return False
    if re.match(r'^\[', s):        # [PÁGINA...] ou [FIM...]
        return False
    if re.match(r'^-\s+\w', s):   # "- S -"
        return False
    # Considera cabeçalho se ≥ 70% dos caracteres alfabéticos forem maiúsculos
    alpha = re.sub(r'[^A-ZÀ-Úa-zà-ú]', '', s)
    if not alpha:
        return False
    upper = sum(1 for c in alpha if c.isupper())
    return (upper / len(alpha)) >= 0.70 and len(s) >= 2


def parse_bullet(content, current_term):
    """
    Dado o conteúdo de um bullet (sem o •), retorna lista de entradas JSON.
    Divide em múltiplas entradas quando há referências a leis diferentes.
    """
    # "Vide X" → entrada informacional
    vide = re.match(r'^[Vv]ide\s+(.+)$', content)
    if vide:
        return [{
            "termo": current_term,
            "etiqueta": ETIQUETA,
            "lei": "",
            "artigos": [f"Vide {vide.group(1).strip()}"]
        }]

    # Separa sub-descrição da referência: "sub desc: art. X, do CP"
    sub_desc = None
    refs_text = content
    colon = content.find(':')
    if colon > 0:
        before = content[:colon].strip()
        after  = content[colon + 1:].strip()
        # Só é sub-descrição se não começar com palavra-chave de referência
        if not re.match(r'^(arts?|Súm|SV|Lei|LC|Dec)\.?\s', before, re.IGNORECASE):
            sub_desc = before
            refs_text = after

    termo = f"{current_term} > {sub_desc}" if sub_desc else current_term

    # Divide referências por ";" para separar leis diferentes
    parts = []
    for part in re.split(r';\s*', refs_text):
        part = part.strip()
        if part:
            parts.append([identify_law(part), extract_articles(part)])

    # Parte sem lei herda a lei da próxima parte que tiver (ex.: "art. 94; 107, I, da CF"),
    # ou, na falta, da anterior.
    for i, pr in enumerate(parts):
        if pr[0]:
            continue
        nxt = next((q[0] for q in parts[i + 1:] if q[0]), None)
        prv = next((q[0] for q in reversed(parts[:i]) if q[0]), None)
        pr[0] = nxt or prv

    tem_artigos = any(a for _, a in parts)
    entries = []
    for law, articles in parts:
        if not articles and (tem_artigos or not law):
            continue  # trecho só com a lei (já herdada) ou não reconhecido
        entries.append({
            "termo":    termo,
            "etiqueta": ETIQUETA,
            "lei":      law or "",
            "artigos":  articles
        })

    return entries


# ─────────────────────────────────────────────
# Leitura e transformação
# ─────────────────────────────────────────────
def main():
    with open(INPUT_FILE, encoding='utf-8') as f:
        lines = f.readlines()

    result        = []
    current_term  = None
    skipped       = 0
    total_bullets = 0

    for raw_line in lines:
        line = raw_line.rstrip('\n')
        stripped = line.strip()

        if not stripped:
            continue
        if re.match(r'^\[PÁGINA \d+\]$', stripped):
            continue
        if re.match(r'^-\s+\w.*-\s*$', stripped):   # "- S -"
            continue
        if stripped.startswith('[FIM'):
            continue

        if is_main_heading(stripped):
            current_term = stripped
            continue

        if stripped.startswith('•') and current_term:
            total_bullets += 1
            content = stripped[1:].strip()
            entries = parse_bullet(content, current_term)
            if entries:
                result.extend(entries)
            else:
                skipped += 1

    # Remove duplicatas exatas (ex.: ANPP aparecia com lei="" e lei="CPP")
    vistos, unicos = set(), []
    for e in result:
        chave = (e['termo'], e['lei'], tuple(e['artigos']))
        if chave not in vistos:
            vistos.add(chave)
            unicos.append(e)
    duplicatas = len(result) - len(unicos)
    result = unicos

    # Correções manuais: o próprio Vade Mecum omite a lei nestas remissões
    CORRECOES = {
        ('COMPETÊNCIA > limite territorial incerto', '70'):        'CPP',
        ('CRIMES CONTRA A PAZ PÚBLICA > milícia privada', '288-A'): 'CP',
        ('INJÚRIA', '140'):                                        'CP',
    }
    for e in result:
        if not e['lei'] and e['artigos']:
            e['lei'] = CORRECOES.get((e['termo'], e['artigos'][0]), '')

    oab     = [e for e in result if e['lei'] == 'OAB']
    restante = [e for e in result if e['lei'] != 'OAB']

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(restante, f, ensure_ascii=False, indent=2)

    with open(OUTPUT_OAB_FILE, 'w', encoding='utf-8') as f:
        json.dump(oab, f, ensure_ascii=False, indent=2)

    print("=" * 55)
    print("  Fase 3 - Transformacao OCR para JSON concluida")
    print("=" * 55)
    print(f"  Bullets processados : {total_bullets}")
    print(f"  Entradas geradas    : {len(restante)}  (indice-remissivo.json)")
    print(f"  Entradas OAB        : {len(oab)}  (indice-remissivo-oab.json)")
    print(f"  Duplicatas removidas: {duplicatas}")
    print(f"  Sem lei             : {sum(1 for e in restante if not e['lei'])}")
    print(f"  Bullets ignorados   : {skipped}  (referências não reconhecidas)")
    print("=" * 55)


if __name__ == "__main__":
    main()
