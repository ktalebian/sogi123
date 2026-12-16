"""Add accessible, crawlable HTML indexes alongside the archived Vue catalogues."""
import argparse
from html import escape, unescape
import json
from pathlib import Path
import re
import unicodedata
from urllib.parse import unquote, urlsplit

DIST = Path(__file__).resolve().parent.parent / "dist"
DATA = DIST / "_archive/catalog"
BEGIN = "<!-- catalogue index -->"
END = "<!-- end catalogue index -->"
PAGES = {
    "resource": ("resources", "ressources"),
    "question": ("our-work/questions-answered", "notre-travail/les-reponses-a-vos-questions"),
    "posts": ("updates", "actualites"),
    "search": ("_archive/search/en", "_archive/search/fr"),
}
LABELS = {
    "resource": ("Browse all resources by title", "Parcourir toutes les ressources par titre"),
    "question": ("Browse all questions", "Parcourir toutes les questions"),
    "posts": ("Browse all updates", "Parcourir toutes les actualités"),
    "search": ("Browse the site by title", "Parcourir le site par titre"),
}
APPS = {
    "resource": ("resourceApp", "resourceApp"),
    "question": ("questionApp", "questionsApp"),
    "posts": ("updatesApp", "updatesApp"),
}

RESOURCE_TOPICS = {
    "en": ("Explore teaching resources by topic", [
        ("/question/what-does-sogi-mean/", "What SOGI means in schools"),
        ("/resource/4-5-physical-and-health-education-gender-identity-media-and-stereotypes/",
         "Gender identity and media stereotypes (grades 4–5)"),
        ("/resource/5-6-7-social-studies-lgbtq-human-rights/", "LGBTQ+ rights in Canada (grades 5–7)"),
    ]),
    "fr": ("Explorer les ressources par thème", [
        ("/question/que-signifie-osig/", "Que signifie l’OSIG à l’école?"),
        ("/resource/education-physique-et-sante-4e-et-5e-annee-identite-de-genre-medias-et-stereotypes/",
         "Identité de genre et stéréotypes dans les médias (4e et 5e année)"),
        ("/resource/sciences-humaines-5e-a-la-7e-annee-droits-des-personnes-lgbtq/",
         "Droits des personnes LGBTQ+ au Canada (5e à 7e année)"),
    ]),
}

# Archived downloads without a direct link from an indexable page. Keep titles
# in the document's language, even when browsing the other catalogue.
SUPPLEMENTARY_PDFS = {
    "en": [
        ("/wp-content/uploads/2025/11/EN-What-is-SOGI-123.pdf", "What is SOGI 123?"),
        ("/_resources/apsc-saravyc.sites.olt.ubc.ca/SOGI-123-Eval-Executive-Summary.pdf",
         "Evaluation of SOGI 123 in BC – executive summary"),
        ("/wp-content/uploads/2024/08/Parent-Resources_Facilitators_Guide.pdf",
         "Introduction to SOGI-inclusive education for parents – facilitator’s guide"),
        ("/wp-content/uploads/2024/08/SOGI-Indigeneity-Facilitators-Guide.pdf",
         "SOGI + Indigeneity – facilitator’s guide"),
        ("/wp-content/uploads/2024/06/Two-Spirit-Resurgence-Finding-Belonging-in-SOGI-Inclusive-Frameworks.pdf",
         "Two-Spirit Resurgence – Finding Belonging in SOGI Inclusive Frameworks"),
        ("/_resources/static1.squarespace.com/K-12-SOGI-Books-List.pdf",
         "SOGI-inclusive books for K–12 schools"),
        ("/wp-content/uploads/2024/06/FINAL-47000Beads.pdf",
         "47,000 Beads – diversity in sports lesson plan (K–5)"),
        ("/wp-content/uploads/2024/08/Lesson-Plan-Surviving-the-City.pdf",
         "Surviving the City – graphic novel unit plan (grades 6–12)"),
        ("/wp-content/uploads/2024/05/Pink-Shirt-Day-Guide-Updated-2022.pdf", "Pink Shirt Day Toolkit (2022)"),
        ("/_resources/teachers.ab.ca/PD-188b-1_SafeSpacesPoster8-5x11-2021-03.pdf", "Safe Space poster"),
        ("/wp-content/uploads/2025/08/Albertas-Education-Amendment-Act-2024-Whats-Changed-Roadmap-2.pdf",
         "Alberta’s Education Amendment Act, 2024 – What’s Changed"),
        ("/wp-content/uploads/2025/09/Albertas-Education-Amendment-Act-2024-What-Stays-the-Same-Green-Flags2.pdf",
         "Alberta’s Education Amendment Act, 2024 – What Stays the Same"),
    ],
    "fr": [
        ("/wp-content/uploads/2025/11/FR-Quest-ce-que-SOGI-123.pdf", "Qu’est-ce que SOGI 123?"),
        ("/wp-content/uploads/2024/08/SOGI123_ResourceGuide_FR.pdf",
         "L’éducation OSIG-inclusive – guide de ressources"),
        ("/wp-content/uploads/2024/06/FR_Parents-Facilitation-Ressources.pdf",
         "Introduction à l’éducation inclusive en matière d’OSIG pour les parents – guide d’animation"),
        ("/wp-content/uploads/2024/11/FR-Amour-intergenerationnel-Plan-de-lecon.pdf",
         "Amour intergénérationnel – plan de leçon (8e à 12e année)"),
    ],
}
PARENT_BROCHURES = [
    ("en", "English", "anglais", "SOGI123_ParentBrochure_English.pdf"),
    ("fr", "French", "français", "SOGI123_Parent_Brochure_French.pdf"),
    ("ar", "Arabic", "arabe", "SOGI123_ParentBrochure_Arabic.pdf"),
    ("fa", "Farsi", "persan", "SOGI123_ParentBrochure_Farsi.pdf"),
    ("pa", "Punjabi", "pendjabi", "SOGI123_Parent_Brochure_Punjabi.pdf"),
]


def supplementary_index(languages):
    french = languages[0] == "fr"
    summary = "Ressources complémentaires (PDF)" if french else "Additional resources (PDF)"
    block = ['<details id="supplementary-pdfs" class="catalogue-index">',
             f'  <summary>{summary}</summary>']

    def pdf_link(path, label, language):
        if not (DIST / path.lstrip("/")).is_file():
            raise ValueError(f"Missing supplementary PDF: {path}")
        return f'    <li><a href="{escape(path, quote=True)}" hreflang="{language}">{escape(label)}</a></li>'

    for group in languages:
        heading = "Français" if group == "fr" else "English"
        block.extend([f'  <h2 class="h4" lang="{group}">{heading}</h2>', f'  <ul lang="{group}">'])
        block.extend(pdf_link(path, label, group) for path, label in SUPPLEMENTARY_PDFS[group])
        block.append("  </ul>")
    heading = "Brochures SOGI 123 pour les parents" if french else "SOGI 123 parent brochures"
    block.extend([f'  <h2 class="h4">{heading}</h2>', "  <ul>"])
    for language, en, fr, filename in PARENT_BROCHURES:
        label = f"Brochure en {fr}" if french else f"Parent brochure in {en}"
        block.append(pdf_link(f"/wp-content/uploads/2024/08/{filename}", label, language))
    return [*block, "  </ul>", "</details>"]


def update_resource_topics(markup, language):
    heading, topics = RESOURCE_TOPICS[language]
    nav = ['<nav class="resource-topics" aria-labelledby="resource-topics-title">',
           f'  <h2 class="h4" id="resource-topics-title">{escape(heading)}</h2>', '  <ul>']
    for path, label in topics:
        if not (DIST / path.strip("/") / "index.html").is_file():
            raise ValueError(f"Missing topic link: {path}")
        nav.append(f'    <li><a href="{escape(path, quote=True)}">{escape(label)}</a></li>')
    nav.extend(['  </ul>', '</nav>'])
    # Place the links between the filters and the first resource card.
    marker = '<ul v-show="loadResults" class="card-container">'
    pattern = r'(?:<nav class="resource-topics"[^>]*>.*?</nav>\s*)?' + re.escape(marker)
    markup, count = re.subn(pattern, "\n".join(nav) + "\n\t" + marker, markup, flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one resource results list for {language}")
    return markup


def title(row):
    value = row["title"]
    return unescape(value["rendered"] if isinstance(value, dict) else value)


def alphabetical(row):
    plain = unicodedata.normalize("NFD", title(row).casefold())
    return "".join(char for char in plain if not unicodedata.combining(char))


def index_markup(kind, language):
    filename = "search-" + language if kind == "search" else kind
    rows = json.loads((DATA / (filename + ".json")).read_text())
    french = language == "fr"
    block = [BEGIN, '<details id="catalogue-index" class="catalogue-index">',
             f'  <summary>{LABELS[kind][int(french)]}</summary>']
    languages = [language]
    if kind == "resource":
        languages.append("en" if french else "fr")
    for group in languages:
        group_rows = [row for row in rows if row.get("language", language) == group]
        if kind != "posts":
            group_rows.sort(key=alphabetical)
        if kind == "resource":
            label = {"en": "English", "fr": "Français"}[group]
            block.append(f'  <h2 class="h4" lang="{group}">{label}</h2>')
        block.append(f'  <ul lang="{group}">')
        for row in group_rows:
            path = row["link"]
            parsed = urlsplit(path)
            if parsed.netloc or not path.startswith("/") or not (DIST / unquote(parsed.path).strip("/") / "index.html").is_file():
                raise ValueError(f"Missing local catalogue destination: {path}")
            block.append(f'    <li><a href="{escape(path, quote=True)}">{escape(title(row))}</a></li>')
        block.append("  </ul>")
    block.append("</details>")
    if kind == "resource":
        block.extend(supplementary_index(languages))
    return "\n".join([*block, END])


def update(kind, language, path, check):
    page = DIST / path / "index.html"
    original = page.read_text()
    markup = original
    contents = index_markup(kind, language)
    if BEGIN in markup:
        markup, count = re.subn(re.escape(BEGIN) + ".*?" + re.escape(END), lambda _: contents, markup, flags=re.S)
    elif kind == "search":
        # Leave the directory inside the section but outside Vue's conditional result template.
        marker = "</section><!-- #primary -->"
        count = markup.count(marker)
        markup = markup.replace(marker, contents + "\n" + marker)
    else:
        app_id, end_comment = APPS[kind]
        marker = f"<!-- #{end_comment}-->"
        count = markup.count(marker)
        markup = markup.replace(marker, marker + "\n" + contents)
        # Vue removes v-cloak after mounting. If scripts are disabled the native index still works.
        markup = markup.replace(f'<div id="{app_id}" data-filter=', f'<div id="{app_id}" v-cloak data-filter=')
    if count != 1:
        raise ValueError(f"Expected one insertion point on {page}")
    if kind == "resource":
        markup = update_resource_topics(markup, language)
    if kind == "search":
        markup = markup.replace('<section class="new-search">', '<section class="new-search" v-cloak>')
        original_heading = "Search Results for: " if language == "en" else "Vos résultats de recherche pour: "
        heading = "Search the archive" if language == "en" else "Rechercher dans les archives"
        markup = markup.replace(f'<h1 class="fade-me">{original_heading}</h1>', f'<h1 class="fade-me">{heading}</h1>')
    if markup != original:
        if check:
            raise SystemExit(f"Stale catalogue index: {path}. Run scripts/build-catalogue-indexes.py.")
        page.write_text(markup)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true", help="Report a stale index without writing files.")
args = parser.parse_args()

for kind, paths in PAGES.items():
    for language, path in zip(("en", "fr"), paths):
        update(kind, language, path, args.check)
