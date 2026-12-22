"""Build the editable Word companion to the Sahad management application.

Run with the DSH bundled Python:
  python docs/application-source/build_docx.py
The polished, paginated PDF is produced from application.html by render.mjs;
this Word file carries the same content and structure for editing and sign-off.
"""

from __future__ import annotations

from pathlib import Path

from docx import Document
from docx.enum.style import WD_STYLE_TYPE
from docx.enum.table import WD_ALIGN_VERTICAL, WD_ROW_HEIGHT_RULE, WD_TABLE_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Cm, Pt, RGBColor


HERE = Path(__file__).resolve().parent
DOCS = HERE.parent
ASSETS = HERE / "assets"
LOGO = ASSETS / "sahad-logo.png"
DASHBOARD = ASSETS / "dashboard-crop.png"
OUTPUT = DOCS / "Sahad-Bespoke-Accounting-Application.docx"

NAVY = "102B3F"
NAVY_2 = "173F5F"
GREEN = "0D7C59"
GREEN_DEEP = "095C43"
GOLD = "C7A15A"
INK = "263C43"
MUTED = "61726C"
LINE = "E5DFD3"
CREAM = "FBF8F1"
GOLD_SOFT = "FBF5E9"
GREEN_SOFT = "F0F8F4"
NAVY_SOFT = "F2F6F8"
WHITE = "FFFFFF"


def color(hex_value: str) -> RGBColor:
    return RGBColor.from_string(hex_value)


def set_run(run, *, font="Calibri", size=10, text_color=INK, bold=False, italic=False, caps=False, spacing=None):
    run.font.name = font
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), font)
    run.font.size = Pt(size)
    run.font.color.rgb = color(text_color)
    run.font.bold = bold
    run.font.italic = italic
    if caps:
        run.font.all_caps = True
    if spacing is not None:
        rPr = run._element.get_or_add_rPr()
        sp = OxmlElement("w:spacing")
        sp.set(qn("w:val"), str(spacing))
        rPr.append(sp)
    return run


def rich(container, parts, *, size=10.2, text_color=INK, font="Calibri", bold=False, italic=False,
         align=None, before=0, after=4, line=1.12, left_indent=None, first_line=None,
         keep_next=False, keep_together=False, style=None):
    """Add a paragraph from a string or a list of (text, overrides) tuples."""
    parts = normalized_parts(parts)
    p = container.add_paragraph(style=style) if style else container.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    pf.keep_with_next = keep_next
    pf.keep_together = keep_together
    if align is not None:
        pf.alignment = align
    if left_indent is not None:
        pf.left_indent = Cm(left_indent)
    if first_line is not None:
        pf.first_line_indent = Cm(first_line)
    for text, overrides in parts:
        run = p.add_run(text)
        set_run(
            run,
            font=overrides.get("font", font),
            size=overrides.get("size", size),
            text_color=overrides.get("color", text_color),
            bold=overrides.get("bold", bold),
            italic=overrides.get("italic", italic),
            caps=overrides.get("caps", False),
        )
    return p


def normalized_parts(parts):
    if isinstance(parts, str):
        return [(parts, {})]
    return [(part, {}) if isinstance(part, str) else part for part in parts]


def spacer(doc, pts=3):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.line_spacing = 1
    run = p.add_run("")
    run.font.size = Pt(pts)
    return p


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def margins(cell, top=70, bottom=70, left=95, right=95):
    tcPr = cell._tc.get_or_add_tcPr()
    existing = tcPr.find(qn("w:tcMar"))
    if existing is not None:
        tcPr.remove(existing)
    mar = OxmlElement("w:tcMar")
    for side, value in (("top", top), ("left", left), ("bottom", bottom), ("right", right)):
        el = OxmlElement(f"w:{side}")
        el.set(qn("w:w"), str(value))
        el.set(qn("w:type"), "dxa")
        mar.append(el)
    tcPr.append(mar)


def cell_border(cell, edge, *, color_value=LINE, size=4, value="single"):
    tcPr = cell._tc.get_or_add_tcPr()
    borders = tcPr.find(qn("w:tcBorders"))
    if borders is None:
        borders = OxmlElement("w:tcBorders")
        tcPr.append(borders)
    old = borders.find(qn(f"w:{edge}"))
    if old is not None:
        borders.remove(old)
    el = OxmlElement(f"w:{edge}")
    el.set(qn("w:val"), value)
    el.set(qn("w:sz"), str(size))
    el.set(qn("w:space"), "0")
    el.set(qn("w:color"), color_value)
    borders.append(el)


def table_borders(table, color_value=LINE, size=4, inside=True):
    tblPr = table._tbl.tblPr
    old = tblPr.find(qn("w:tblBorders"))
    if old is not None:
        tblPr.remove(old)
    borders = OxmlElement("w:tblBorders")
    edges = ["top", "left", "bottom", "right"]
    if inside:
        edges += ["insideH", "insideV"]
    for edge in edges:
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "single")
        el.set(qn("w:sz"), str(size))
        el.set(qn("w:space"), "0")
        el.set(qn("w:color"), color_value)
        borders.append(el)
    tblPr.append(borders)


def no_table_borders(table):
    tblPr = table._tbl.tblPr
    old = tblPr.find(qn("w:tblBorders"))
    if old is not None:
        tblPr.remove(old)
    borders = OxmlElement("w:tblBorders")
    for edge in ["top", "left", "bottom", "right", "insideH", "insideV"]:
        el = OxmlElement(f"w:{edge}")
        el.set(qn("w:val"), "nil")
        borders.append(el)
    tblPr.append(borders)


def set_table_width(table, widths):
    table.autofit = False
    table.alignment = WD_TABLE_ALIGNMENT.CENTER
    tblPr = table._tbl.tblPr
    layout = OxmlElement("w:tblLayout")
    layout.set(qn("w:type"), "fixed")
    tblPr.append(layout)
    for index, width in enumerate(widths):
        table.columns[index].width = Cm(width)
        for cell in table.columns[index].cells:
            cell.width = Cm(width)


def keep_row_together(row):
    trPr = row._tr.get_or_add_trPr()
    cant = OxmlElement("w:cantSplit")
    trPr.append(cant)


def repeat_header(row):
    trPr = row._tr.get_or_add_trPr()
    hdr = OxmlElement("w:tblHeader")
    trPr.append(hdr)


def first_para(cell):
    p = cell.paragraphs[0]
    p.text = ""
    return p


def cell_text(cell, parts, *, size=8.4, text_color=INK, bold=False, after=0, before=0, line=1.08,
              align=None, first=True, font="Calibri"):
    parts = normalized_parts(parts)
    p = cell.paragraphs[0] if first else cell.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(before)
    pf.space_after = Pt(after)
    pf.line_spacing = line
    if align is not None:
        pf.alignment = align
    for text, overrides in parts:
        run = p.add_run(text)
        set_run(
            run,
            font=overrides.get("font", font),
            size=overrides.get("size", size),
            text_color=overrides.get("color", text_color),
            bold=overrides.get("bold", bold),
            italic=overrides.get("italic", False),
        )
    return p


def table(doc, headers, rows, widths, *, header_bg=NAVY, header_color=WHITE, font_size=8.3,
          header_size=7.2, first_col_bold=False, first_col_color=NAVY, row_bgs=None,
          top_bottom=55, left_right=80, header_top_bottom=65, after_space=3,
          row_colors=None, first_col_width_bold=True):
    count = len(rows) + (1 if headers else 0)
    cols = len(widths)
    t = doc.add_table(rows=count, cols=cols)
    set_table_width(t, widths)
    table_borders(t, LINE, 4)
    start = 0
    if headers:
        hrow = t.rows[0]
        repeat_header(hrow)
        keep_row_together(hrow)
        for col_idx, text in enumerate(headers):
            cell = hrow.cells[col_idx]
            shade(cell, header_bg)
            margins(cell, header_top_bottom, header_top_bottom, left_right, left_right)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            cell_text(
                cell, [(text, {"bold": True, "color": header_color, "size": header_size})],
                size=header_size, text_color=header_color, bold=True,
            )
        start = 1
    for r_idx, row_data in enumerate(rows):
        row = t.rows[start + r_idx]
        keep_row_together(row)
        fill = row_bgs[r_idx] if row_bgs and r_idx < len(row_bgs) and row_bgs[r_idx] else None
        for c_idx, value in enumerate(row_data):
            cell = row.cells[c_idx]
            margins(cell, top_bottom, top_bottom, left_right, left_right)
            cell.vertical_alignment = WD_ALIGN_VERTICAL.TOP
            if fill:
                shade(cell, fill)
            color_for_cell = MUTED if (c_idx == 1 and cols == 3 and not first_col_bold) else INK
            if row_colors and r_idx < len(row_colors) and row_colors[r_idx]:
                color_for_cell = row_colors[r_idx]
            if first_col_bold and c_idx == 0:
                cell_text(cell, [(value, {"bold": True, "color": first_col_color})], size=font_size, bold=True)
            else:
                cell_text(cell, value, size=font_size, text_color=color_for_cell)
    spacer(doc, after_space)
    return t


def callout(doc, title, body_parts, *, tone="gold", width=17.2, size=8.9, title_size=9.3):
    palette = {
        "gold": (GOLD, GOLD_SOFT),
        "green": (GREEN, GREEN_SOFT),
        "navy": (NAVY_2, NAVY_SOFT),
    }
    accent, fill = palette[tone]
    body_parts = normalized_parts(body_parts)
    t = doc.add_table(rows=1, cols=1)
    set_table_width(t, [width])
    no_table_borders(t)
    cell = t.cell(0, 0)
    shade(cell, fill)
    cell_border(cell, "left", color_value=accent, size=22)
    margins(cell, 110, 110, 155, 145)
    cell_text(cell, [(title, {"bold": True, "color": NAVY, "size": title_size})], size=title_size, bold=True, after=3)
    cell_text(cell, body_parts, size=size, text_color="40564C", after=0, line=1.12, first=False)
    spacer(doc, 5)
    return t


def callout_row(doc, items, widths=(8.9, 8.3), size=8.25, title_size=8.9):
    palette = {"gold": (GOLD, GOLD_SOFT), "green": (GREEN, GREEN_SOFT), "navy": (NAVY_2, NAVY_SOFT)}
    t = doc.add_table(rows=1, cols=len(items))
    set_table_width(t, list(widths))
    no_table_borders(t)
    for idx, (title, body_parts, tone) in enumerate(items):
        accent, fill = palette[tone]
        cell = t.cell(0, idx)
        shade(cell, fill)
        cell_border(cell, "left", color_value=accent, size=20)
        margins(cell, 105, 105, 135, 130)
        body_parts = normalized_parts(body_parts)
        cell_text(cell, [(title, {"bold": True, "color": NAVY, "size": title_size})], size=title_size, bold=True, after=3)
        cell_text(cell, body_parts, size=size, text_color="40564C", after=0, line=1.1, first=False)
    spacer(doc, 5)
    return t


def bottom_border(p, color_value=LINE, size=4, space=5):
    pPr = p._p.get_or_add_pPr()
    old = pPr.find(qn("w:pBdr"))
    if old is not None:
        pPr.remove(old)
    pBdr = OxmlElement("w:pBdr")
    bottom = OxmlElement("w:bottom")
    bottom.set(qn("w:val"), "single")
    bottom.set(qn("w:sz"), str(size))
    bottom.set(qn("w:space"), str(space))
    bottom.set(qn("w:color"), color_value)
    pBdr.append(bottom)
    pPr.append(pBdr)


def add_field(run, instr, *, size=7.4, text_color=MUTED, bold=False):
    begin = OxmlElement("w:fldChar")
    begin.set(qn("w:fldCharType"), "begin")
    in_text = OxmlElement("w:instrText")
    in_text.set(qn("xml:space"), "preserve")
    in_text.text = instr
    sep = OxmlElement("w:fldChar")
    sep.set(qn("w:fldCharType"), "separate")
    value = OxmlElement("w:t")
    value.text = "1"
    end = OxmlElement("w:fldChar")
    end.set(qn("w:fldCharType"), "end")
    run._r.append(begin)
    run._r.append(in_text)
    run._r.append(sep)
    run._r.append(value)
    run._r.append(end)
    set_run(run, size=size, text_color=text_color, bold=bold)


def tabbed(doc_or_header, left_parts, right_parts, *, width_cm=17.2, size=7.0, before=0, after=0,
           bottom_line=False, bottom_color=LINE, bottom_size=4):
    p = doc_or_header.add_paragraph()
    p.paragraph_format.tab_stops.add_tab_stop(Cm(width_cm), WD_TAB_ALIGNMENT.RIGHT)
    p.paragraph_format.space_before = Pt(before)
    p.paragraph_format.space_after = Pt(after)
    p.paragraph_format.line_spacing = 1.05
    for text, opts in left_parts:
        run = p.add_run(text)
        set_run(run, size=opts.get("size", size), text_color=opts.get("color", MUTED), bold=opts.get("bold", False))
    p.add_run("\t")
    for text, opts in right_parts:
        run = p.add_run(text)
        set_run(run, size=opts.get("size", size), text_color=opts.get("color", MUTED), bold=opts.get("bold", False))
    if bottom_line:
        bottom_border(p, bottom_color, bottom_size, 4)
    return p


def page_break(doc):
    doc.add_page_break()


def add_bullet(doc, parts, *, marker="•", size=9.0, after=2.4, accent=GREEN, indent=0.42):
    parts = normalized_parts(parts)
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.left_indent = Cm(indent)
    pf.first_line_indent = Cm(-indent)
    pf.space_before = Pt(0)
    pf.space_after = Pt(after)
    pf.line_spacing = 1.08
    set_run(p.add_run(marker + "  "), size=size, text_color=accent, bold=True)
    for text, opts in parts:
        set_run(
            p.add_run(text),
            size=opts.get("size", size),
            text_color=opts.get("color", INK),
            bold=opts.get("bold", False),
            italic=opts.get("italic", False),
        )
    return p


def setup_styles(doc):
    styles = doc.styles
    normal = styles["Normal"]
    normal.font.name = "Calibri"
    normal._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Calibri")
    normal.font.size = Pt(10.2)
    normal.font.color.rgb = color(INK)
    normal.paragraph_format.space_after = Pt(4)
    normal.paragraph_format.line_spacing = 1.12

    h1 = styles["Heading 1"]
    h1.font.name = "Georgia"
    h1._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Georgia")
    h1.font.size = Pt(22.5)
    h1.font.bold = False
    h1.font.color.rgb = color(NAVY)
    h1.paragraph_format.space_before = Pt(1)
    h1.paragraph_format.space_after = Pt(6)
    h1.paragraph_format.line_spacing = 1.0
    h1.paragraph_format.keep_with_next = True

    h2 = styles["Heading 2"]
    h2.font.name = "Georgia"
    h2._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Georgia")
    h2.font.size = Pt(13)
    h2.font.bold = True
    h2.font.color.rgb = color(NAVY)
    h2.paragraph_format.space_before = Pt(10)
    h2.paragraph_format.space_after = Pt(4)
    h2.paragraph_format.keep_with_next = True

    h3 = styles["Heading 3"]
    h3.font.name = "Calibri"
    h3._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"), "Calibri")
    h3.font.size = Pt(9.2)
    h3.font.bold = True
    h3.font.color.rgb = color(GREEN_DEEP)
    h3.paragraph_format.space_before = Pt(7)
    h3.paragraph_format.space_after = Pt(3)
    h3.paragraph_format.keep_with_next = True

    # Remove theme-font references so Georgia / Calibri and the explicit
    # colours above win consistently in Microsoft Word and LibreOffice.
    for built_in in (h1, h2, h3):
        r_pr = built_in.element.get_or_add_rPr()
        r_fonts = r_pr.find(qn("w:rFonts"))
        if r_fonts is not None:
            for attr in ("asciiTheme", "hAnsiTheme", "eastAsiaTheme", "cstheme"):
                r_fonts.attrib.pop(qn(f"w:{attr}"), None)
        color_el = r_pr.find(qn("w:color"))
        if color_el is not None:
            for attr in ("themeColor", "themeTint", "themeShade"):
                color_el.attrib.pop(qn(f"w:{attr}"), None)

    kicker = styles.add_style("Sahad Kicker", WD_STYLE_TYPE.PARAGRAPH)
    kicker.base_style = styles["Normal"]
    kicker.font.name = "Calibri"
    kicker.font.size = Pt(8.0)
    kicker.font.bold = True
    kicker.font.color.rgb = color(GREEN)
    kicker.paragraph_format.space_after = Pt(4)
    kicker.paragraph_format.keep_with_next = True

    lead = styles.add_style("Sahad Lead", WD_STYLE_TYPE.PARAGRAPH)
    lead.base_style = styles["Normal"]
    lead.font.name = "Calibri"
    lead.font.size = Pt(11.0)
    lead.font.color.rgb = color("4D635B")
    lead.paragraph_format.space_after = Pt(8)
    lead.paragraph_format.line_spacing = 1.15


def kicker(doc, text):
    return rich(doc, text.upper(), style="Sahad Kicker", size=8.0, text_color=GREEN, bold=True, after=3, keep_next=True, line=1.05)


def h1(doc, text):
    p = doc.add_paragraph(style="Heading 1")
    set_run(p.add_run(text), font="Georgia", size=22.5, text_color=NAVY)
    return p


def h2(doc, text):
    p = doc.add_paragraph(style="Heading 2")
    set_run(p.add_run(text), font="Georgia", size=13, text_color=NAVY, bold=True)
    return p


def h3(doc, text):
    p = doc.add_paragraph(style="Heading 3")
    set_run(p.add_run(text.upper()), font="Calibri", size=9.2, text_color=GREEN_DEEP, bold=True)
    return p


def lead(doc, text):
    return rich(doc, text, style="Sahad Lead", size=11.0, text_color="4D635B", after=8, line=1.15)


def body(doc, parts, *, after=4.5, size=10.2, line=1.12):
    return rich(doc, parts, size=size, text_color=INK, after=after, line=line)


def note(doc, text):
    return rich(doc, text, size=7.6, text_color="7D8982", after=5, line=1.1)


def setup_header_footer(doc):
    section = doc.sections[0]
    header = section.header
    footer = section.footer
    header.paragraphs[0].text = ""
    footer.paragraphs[0].text = ""

    p = header.paragraphs[0]
    p.paragraph_format.tab_stops.add_tab_stop(Cm(17.2), WD_TAB_ALIGNMENT.RIGHT)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.05
    for text, opts in [
        ("SAHAD HOSPITALS LTD", {"bold": True, "color": NAVY}),
        ("  •  APPLICATION FOR A BESPOKE ACCOUNTING SOLUTION", {"color": MUTED}),
    ]:
        set_run(p.add_run(text), size=7.0, text_color=opts["color"], bold=opts.get("bold", False))
    p.add_run("\t")
    set_run(p.add_run("ASAA ROYALS ASSOCIATES"), size=7.0, text_color=GOLD, bold=True)
    bottom_border(p, LINE, 4, 4)

    fp = footer.paragraphs[0]
    fp.paragraph_format.tab_stops.add_tab_stop(Cm(17.2), WD_TAB_ALIGNMENT.RIGHT)
    fp.paragraph_format.space_before = Pt(2)
    fp.paragraph_format.line_spacing = 1.0
    set_run(fp.add_run("Private & confidential · For management consideration"), size=7.0, text_color="8C928A")
    fp.add_run("\t")
    set_run(fp.add_run("Page "), size=7.2, text_color=MUTED)
    r = fp.add_run()
    add_field(r, "PAGE", size=7.2, text_color=NAVY, bold=True)
    set_run(fp.add_run(" of "), size=7.2, text_color=MUTED)
    r = fp.add_run()
    add_field(r, "NUMPAGES", size=7.2, text_color=NAVY, bold=True)


def build():
    doc = Document()
    setup_styles(doc)
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(1.95)
    section.bottom_margin = Cm(1.75)
    section.left_margin = Cm(1.9)
    section.right_margin = Cm(1.9)
    section.header_distance = Cm(0.78)
    section.footer_distance = Cm(0.7)
    section.different_first_page_header_footer = True
    setup_header_footer(doc)
    # Word populates PAGE / NUMPAGES when opening.
    update = OxmlElement("w:updateFields")
    update.set(qn("w:val"), "true")
    doc.settings.element.append(update)

    props = doc.core_properties
    props.title = "A bespoke accounting solution for Sahad Hospitals"
    props.subject = "Application for Management approval — transition from QuickBooks Online to a bespoke accounting solution"
    props.author = "Asaa Royals Associates"
    props.keywords = "Sahad Hospitals, Asaa Royals Associates, bespoke accounting, QBO, management application"
    props.comments = "Prepared for the Management of Sahad Hospitals Ltd · 22 December 2026"

    # ------------------------------------------------------------------ #
    # COVER
    # ------------------------------------------------------------------ #
    banner = doc.add_table(rows=1, cols=2)
    set_table_width(banner, [10.4, 6.8])
    no_table_borders(banner)
    for cell in banner.rows[0].cells:
        shade(cell, NAVY)
        margins(cell, 245, 245, 175, 160)
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER

    left = banner.cell(0, 0)
    p = left.paragraphs[0]
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.line_spacing = 1.0
    p.add_run().add_picture(str(LOGO), width=Cm(1.55))
    r = p.add_run("   sahad")
    set_run(r, font="Georgia", size=28, text_color=WHITE, bold=False)
    p.add_run().add_break()
    r = p.add_run("              H O S P I T A L S")
    set_run(r, size=6.4, text_color="B7D0C4", bold=True, spacing=40)

    right = banner.cell(0, 1)
    cell_text(
        right,
        [("ASAA ROYALS ASSOCIATES", {"bold": True, "color": "EED7AA", "size": 8.3})],
        size=8.3, text_color="EED7AA", bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, after=3,
    )
    cell_text(
        right,
        [("MANAGEMENT APPLICATION · DECEMBER 2026", {"bold": True, "color": "B9CCC6", "size": 6.4})],
        size=6.4, text_color="B9CCC6", bold=True, align=WD_ALIGN_PARAGRAPH.RIGHT, after=0, first=False,
    )
    spacer(doc, 18)

    kicker(doc, "Application for management approval")
    title_parts = [
        ("A bespoke accounting solution\nfor ", {"font": "Georgia", "size": 34, "color": NAVY}),
        ("Sahad Hospitals.", {"font": "Georgia", "size": 34, "color": GREEN, "italic": True}),
    ]
    # Line break inside a run is preserved as \n by python-docx -> w:br
    rich(doc, title_parts, font="Georgia", size=34, text_color=NAVY, after=10, line=1.02)
    rich(
        doc,
        "A written case for transitioning from QuickBooks Online to a finance workspace built around Sahad’s ledger, its people and its revenue model.",
        size=12.2, text_color="4D635B", after=12, line=1.15,
    )
    rich(doc, "—", size=14, text_color=GOLD, after=12, line=1.0)

    costs = doc.add_table(rows=1, cols=3)
    set_table_width(costs, [5.75, 5.75, 5.7])
    table_borders(costs, "E1D8C7", 5)
    cost_cells = costs.rows[0].cells
    cost_data = [
        ("RECURRING SOFTWARE FEE", "$50", " / month", "The same monthly subscription currently paid for QBO — approximately $600 a year. No increase is proposed.", True),
        ("ONE-OFF LOGISTICS COST", "₦500,000", "", "Estimated logistics cost of development. A one-off contribution — not a development fee.", False),
        ("DEVELOPMENT FEE", "₦0", "", "No separate fee for building the solution is included in this application.", False),
    ]
    for cell, (label, value, suffix, desc, highlight) in zip(cost_cells, cost_data):
        margins(cell, 150, 135, 140, 125)
        shade(cell, "F2FAF6" if highlight else WHITE)
        cell_border(cell, "top", color_value=GREEN if highlight else "E1D8C7", size=12 if highlight else 5)
        cell_text(cell, [(label, {"bold": True, "color": "7D877E", "size": 6.8})], size=6.8, bold=True, after=5)
        p_val = cell.add_paragraph()
        p_val.paragraph_format.space_after = Pt(4)
        p_val.paragraph_format.line_spacing = 1.0
        set_run(p_val.add_run(value), font="Georgia", size=25, text_color=GREEN_DEEP if highlight else NAVY)
        if suffix:
            set_run(p_val.add_run(suffix), size=10.5, text_color=INK)
        cell_text(cell, desc, size=8.2, text_color=MUTED, first=False, after=0, line=1.12)
    spacer(doc, 9)

    bottom_rule = doc.add_paragraph()
    bottom_border(bottom_rule, "DFD7C8", 4, 2)
    bottom_rule.paragraph_format.space_after = Pt(5)
    bottom_rule.paragraph_format.line_spacing = 1.0

    meta = doc.add_table(rows=1, cols=3)
    set_table_width(meta, [6.3, 6.3, 4.6])
    no_table_borders(meta)
    meta_data = [
        ("SUBMITTED TO", "The Management", "Sahad Hospitals Ltd"),
        ("SUBMITTED BY", "Asaa Royals Associates", "Accounting solution development partner"),
        ("DATE", "22 December 2026", "For consideration and approval"),
    ]
    for cell, (label, value, sub) in zip(meta.rows[0].cells, meta_data):
        margins(cell, 40, 40, 0, 90)
        cell_text(cell, [(label, {"bold": True, "color": "858B80", "size": 6.7})], size=6.7, bold=True, after=2)
        cell_text(cell, [(value, {"font": "Georgia", "size": 10.2, "color": NAVY})], size=10.2, first=False, after=1, line=1.12)
        cell_text(cell, [(sub, {"size": 8.0, "color": MUTED})], size=8.0, text_color=MUTED, first=False, after=0)
    spacer(doc, 6)
    tabbed(
        doc,
        [("PRIVATE & CONFIDENTIAL · FOR MANAGEMENT CONSIDERATION", {"size": 6.4, "color": "8D9288", "bold": True})],
        [("REF. ARA / SHL / ACCOUNTING / 2026", {"size": 6.4, "color": "8D9288", "bold": True})],
    )

    # ------------------------------------------------------------------ #
    # PAGE 2 · APPLICATION LETTER
    # ------------------------------------------------------------------ #
    page_break(doc)
    rich(doc, "The Management", size=9.0, text_color=NAVY, bold=True, after=0)
    rich(doc, "Sahad Hospitals Ltd", size=8.4, text_color=MUTED, after=4)
    rich(doc, "22 December 2026", font="Georgia", size=11, text_color=NAVY, align=WD_ALIGN_PARAGRAPH.RIGHT, after=8)

    subject = doc.add_table(rows=1, cols=1)
    set_table_width(subject, [17.2])
    no_table_borders(subject)
    scell = subject.cell(0, 0)
    shade(scell, CREAM)
    cell_border(scell, "left", color_value=GOLD, size=22)
    margins(scell, 130, 120, 170, 150)
    cell_text(scell, "APPLICATION FOR APPROVAL:", font="Georgia", size=13.2, text_color=NAVY, bold=True, after=1, line=1.12)
    cell_text(scell, "TRANSITION TO A BESPOKE ACCOUNTING SOLUTION", font="Georgia", size=13.2, text_color=NAVY, bold=True, after=0, line=1.12, first=False)
    spacer(doc, 7)

    body(doc, [("Dear Members of Management,", {"bold": True, "color": NAVY})], size=10.4, after=7)
    body(doc, [
        ("Asaa Royals Associates", {"bold": True}),
        " respectfully applies for Management’s approval to transition ",
        ("Sahad Hospitals Ltd", {"bold": True}),
        " from QuickBooks Online (QBO) to the bespoke accounting solution demonstrated to the team. The team has reviewed the working application and responded positively to its journal-centred design, clearer reporting and focus on the information Sahad’s finance function actually needs.",
    ], size=10.3, after=7)
    body(doc,
         "QBO has been a credible general accounting product. Its established routines, broad set of accounting modules, bank rules and reporting capabilities remain useful. The difficulty is not that QBO is incapable; it is that QBO was designed for a generic business, not for Sahad’s finance-only, revenue-head-driven model. The bespoke application places patient collections by revenue head at the centre of the ledger, supports journal-based control and removes much of the module complexity that Sahad does not use. It can also evolve around the Hospital’s requirements rather than around a fixed product roadmap.",
         size=10.3, after=7)
    body(doc, [
        "The commercial request is deliberately modest. The recurring software subscription will be maintained at ",
        ("$50 per month", {"bold": True}),
        ", approximately ",
        ("$600 per year", {"bold": True}),
        " — the same amount currently paid for QBO. The only additional cost is a ",
        ("one-off logistics cost of development estimated at ₦500,000", {"bold": True}),
        ". No separate development fee is included in this application.",
    ], size=10.3, after=7)

    request = doc.add_table(rows=1, cols=1)
    set_table_width(request, [17.2])
    no_table_borders(request)
    rcell = request.cell(0, 0)
    shade(rcell, GREEN_SOFT)
    cell_border(rcell, "top", color_value="CBE2D6", size=5)
    cell_border(rcell, "bottom", color_value="CBE2D6", size=5)
    cell_border(rcell, "right", color_value="CBE2D6", size=5)
    cell_border(rcell, "left", color_value="CBE2D6", size=5)
    margins(rcell, 115, 115, 145, 135)
    cell_text(rcell, "THE REQUEST AT A GLANCE", size=7.6, text_color=GREEN_DEEP, bold=True, after=4)
    cell_text(rcell, [
        ("$50 / month", {"bold": True, "color": NAVY}),
        " — recurring software fee, unchanged from QBO (approx. $600/year).",
    ], size=9.1, first=False, after=3)
    cell_text(rcell, [
        ("₦500,000", {"bold": True, "color": NAVY}),
        " — one-off logistics cost of development; not a development fee.",
    ], size=9.1, first=False, after=3)
    cell_text(rcell, [
        ("₦0", {"bold": True, "color": NAVY}),
        " — separate development fee. No other incremental cost is proposed.",
    ], size=9.1, first=False, after=0)
    spacer(doc, 6)

    body(doc,
         "The case in this application sets out what QBO provides today, what the bespoke application already demonstrates, how the remaining capabilities will be phased, and the financial and control safeguards proposed. Our recommendation is to approve the transition, with a parallel validation period and formal sign-off before QBO is retired.",
         size=10.3, after=7)
    body(doc,
         "We thank Management for the opportunity to present this work and would be pleased to begin mobilisation on approval.",
         size=10.3, after=9)
    rich(doc, "Yours faithfully,", size=9.8, text_color=INK, after=1)
    rich(doc, "For and on behalf of Asaa Royals Associates", size=9.8, text_color=NAVY, bold=True, after=22)
    rich(doc, "Name: ______________________________________", size=8.6, text_color=MUTED, after=4)
    rich(doc, "Position: ___________________________________", size=8.6, text_color=MUTED, after=4)
    rich(doc, "Date: ______________________________________", size=8.6, text_color=MUTED, after=0)

    # ------------------------------------------------------------------ #
    # PAGE 3 · THE STARTING POINT
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "01 · The starting point")
    h1(doc, "QBO has served Sahad. It is not built around Sahad.")
    lead(doc, "QuickBooks Online is a capable, mature general accounting product. The question is not whether it works; it is whether it fits the way Sahad’s finance function is now required to work.")
    h2(doc, "1.1  What the team currently has in QBO")
    body(doc, "QBO is organised as a broad business-finance suite. Within Sahad’s workspace, the visible menu covers five areas:", after=5)
    table(
        doc,
        ["QBO area", "What the team currently has"],
        [
            ["Accounting", "Client overview · Books review · Bank transactions · Integration transactions · Reconcile · Rules · Chart of accounts · Recurring transactions"],
            ["Expenses & Bills", "Expense transactions · Suppliers · Bills"],
            ["Sales & Get Paid", "Overview · Sales transactions · Invoices · Products & services"],
            ["Customer Hub", "Overview · Customers & leads · Estimate"],
            ["Team", "Employees"],
        ],
        [3.6, 13.6], font_size=8.4, header_size=7.2, first_col_bold=True, row_bgs=[WHITE, "FBFAF7", WHITE, "FBFAF7", WHITE],
    )
    note(doc, "Source: QBO navigation shown by the finance team and reviewed at the demonstration. QBO provides further functionality beyond this menu; the table describes the working set observed at Sahad, not an audit of every plan entitlement or product feature.")
    h2(doc, "What the team rightly values")
    for label, text in [
        ("01", "Established double-entry discipline and an audit trail."),
        ("02", "A broad set of accounting modules that can support many businesses."),
        ("03", "Bank feeds, rules, recurring transactions and app integrations."),
        ("04", "A familiar workspace, search and reporting environment."),
    ]:
        add_bullet(doc, [(f"{label}   ", {"bold": True, "color": GOLD}), (text, {})], size=9.2, after=2.0)
    h2(doc, "Where the fit breaks down for Sahad")
    issues = [
        ("01", "The revenue question sits outside the product.", "QBO can report income by account, but Sahad’s first management question is what was received under each hospital revenue head. The chart supplied for migration had no patient-revenue posting accounts, and the head-level view had to be built around — rather than inside — the accounting system."),
        ("02", "The cost of access rises with the team.", "Subscription and user limits constrain how many people can work in the books or see the reports they need. As the finance function grows, access becomes an upgrade conversation rather than a straightforward extension of the team."),
        ("03", "Breadth creates friction.", "Invoices, estimates, products and services, and sales pipelines support a billing journey that already belongs to Sahad’s hospital operating system. Extra modules slow learning, pull attention away from the finance-only job and contributed to the system being left aside."),
        ("04", "Customisation is constrained.", "A generic product follows a generic roadmap. Sahad cannot easily reshape its chart structure, reporting groups or workflow around its own processes, and formal changes depend on vendor priorities and settings rather than the finance team’s next question."),
    ]
    for num, title, text in issues:
        p = rich(doc, [(num + "  ", {"font": "Georgia", "color": GOLD, "size": 13, "bold": True}), (title, {"bold": True, "color": NAVY, "size": 9.9})], after=1.5, before=4, keep_next=True)
        rich(doc, text, size=8.9, text_color="4E6159", left_indent=0.72, after=5, line=1.1)

    # ------------------------------------------------------------------ #
    # PAGE 4 · THE BESPOKE PROPOSITION
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "02 · The bespoke proposition")
    h1(doc, "One ledger. Eight revenue heads. A clearer view of Sahad.")
    lead(doc, "The working application is not a rebadged QBO. It is a finance workspace shaped around how Sahad’s money is received and spent — already built, demonstrated and reviewed by the team.")
    pillars = [
        ("A journal-first spine", "Every figure in the dashboard and statements is generated from posted double-entry journals. Drafts never touch the ledger; posted entries are reversed, never deleted; every amount can be traced to its source entry."),
        ("Revenue by head, as a first-class view", "Outpatient, inpatient, theatre, maternity, laboratory, radiology, pharmacy and HMO/corporate collections are attributed separately — with receipts, share, monthly trend, prior-year comparison and journal drill-through."),
        ("One complete finance picture", "Profit or loss, financial position, trial balance, general ledger, supplier bills, Accounts Payable tie-out and bank reconciliation are views of the same ledger — not separate spreadsheets that must be reconciled by hand."),
        ("Less system, more fit", "A familiar QBO-style navigation is kept, but the workspace is stripped back to the finance function’s work. Patient charging stays where it belongs — in Sahad’s hospital system — rather than being duplicated here."),
    ]
    pt = doc.add_table(rows=2, cols=2)
    set_table_width(pt, [8.5, 8.7])
    table_borders(pt, "E4E0D6", 4)
    for idx, (title, text) in enumerate(pillars):
        cell = pt.cell(idx // 2, idx % 2)
        margins(cell, 100, 100, 118, 105)
        cell_text(cell, [("▍ ", {"color": GREEN, "bold": True}), (title, {"bold": True, "color": NAVY, "size": 9.8})], size=9.8, bold=True, after=3)
        cell_text(cell, text, size=8.55, text_color="4D6259", first=False, after=0, line=1.1)
    spacer(doc, 7)
    doc.add_picture(str(DASHBOARD), width=Cm(17.1))
    doc.paragraphs[-1].alignment = WD_ALIGN_PARAGRAPH.CENTER
    caption = rich(
        doc,
        [("Working MVP · finance overview", {"bold": True, "color": NAVY}),
         (" — illustrative FY 2026 close at 30 November 2026.", {})],
        size=7.5, text_color="7F8E86", after=4, line=1.1,
    )
    bottom_border(caption, LINE, 4, 6)
    rich(doc, [
        ("Already delivered: ", {"bold": True, "color": GREEN_DEEP}),
        ("the 114-account uploaded chart plus 21 clearly marked posting additions; journal authoring and reversal; revenue and receipts registers; expense analysis; supplier bills and payments; bank reconciliation; a printable management-report pack; and customer, supplier and team directories.", {}),
    ], size=8.7, text_color="4D6259", after=0, line=1.12)

    # ------------------------------------------------------------------ #
    # PAGE 5 · THE COMPARISON
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "03 · The comparison")
    h1(doc, "QBO vs bespoke: where the advantage is real.")
    lead(doc, "The case for change rests on fit, control and focus — not on claiming that a new system is better at everything. The table separates what is already working in the MVP from what will be phased and what is intentionally outside scope.")
    comparison_rows = [
        ["Core ledger", "A mature, general double-entry ledger with chart, transactions and standard controls.", "A journal-first ledger in which every report is derived from posted entries; drafts stay outside the books; reversals preserve the audit trail."],
        ["Revenue by hospital head", "Generic income categories and standard reports; no dedicated hospital revenue-head view.", "Purpose-built view of all eight collection heads, with monthly trend, prior-year comparison, receipts and journal drill-through."],
        ["Patient billing, invoicing & estimates", "Invoices, estimates, products & services and a customer pipeline are included.", "Intentionally outside the current scope: patient charging stays in Sahad’s hospital system. Finance can revisit a finance-side need later if one emerges."],
        ["Bank automation & recurring entries", "Established strengths in bank feeds, bank rules, recurring transactions and integrations.", "Bank register and reconciliation workspace are delivered. Automated feeds, rules and recurring journals are Phase 2 items — not claimed as complete today."],
        ["Bills, suppliers & payables", "Expenses, suppliers and bills in a broad, generic set-up.", "Accrual bills, part-payment tracking, supplier history and automatic tie-out to Accounts Payable (2115), shaped around Sahad’s chart."],
        ["Financial reporting", "Wide library of standard reports; tailoring of presentation and management groups can require workarounds.", "Profit or loss, financial position, trial balance and general ledger from one source — with management-friendly groups, prior-year view, CSV and a printable statement pack."],
        ["Users & access", "User capacity is tied to the subscription plan; adding users can mean an upgrade.", "No per-user licence tier is proposed. Access can be scoped to the finance team and approved reviewers, with controls finalised before go-live."],
        ["Customisation", "A generic product with a shared roadmap; changes depend on vendor priorities and available settings.", "Built for Sahad’s finance model. New reports and refinements can be prioritised around the team’s requirements, under agreed change control."],
        ["Recurring cost", "$50 per month, approximately $600 per year, for the current QBO arrangement.", "Same $50 per month, approximately $600 per year, plus a one-off logistics cost of development estimated at ₦500,000. No development fee."],
        ["Delivery model", "Established international provider; a broad hosted platform with its own support model.", "Managed transition by Asaa Royals Associates: migration support, parallel validation, training and documented acceptance before QBO is retired."],
    ]
    ct = table(
        doc,
        ["Dimension", "QBO today", "Bespoke solution for Sahad"],
        comparison_rows,
        [3.0, 6.0, 8.2], font_size=7.75, header_size=7.0, first_col_bold=True,
        row_bgs=[WHITE if i % 2 == 0 else "FBFAF7" for i in range(len(comparison_rows))],
        top_bottom=42, left_right=65, header_top_bottom=55, after_space=2,
    )
    # Tint the bespoke column lightly.
    for row in ct.rows[1:]:
        shade(row.cells[2], "F3FAF6")
    spacer(doc, 4)
    callout_row(doc, [
        ("Where QBO remains stronger today",
         "QBO has broader out-of-the-box scope: invoicing, estimates, product catalogue, connected banking, third-party apps and a long operating history. This application does not pretend the MVP replicates all of it. It argues that most of that breadth is not needed for Sahad’s finance-only use case, and that the missing automation can be prioritised after the core ledger and reporting are live.",
         "navy"),
        ("Where bespoke is better for Sahad",
         "It is deeper precisely where Sahad needs depth: revenue-head collections, journal auditability, chart and report structure, payables tie-out, an open seat model, and a delivery partner who can shape the next increment around the Hospital rather than a global product plan.",
         "green"),
    ], widths=(8.9, 8.3), size=8.0, title_size=8.8)

    # ------------------------------------------------------------------ #
    # PAGE 6 · FINANCIAL CONSIDERATION
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "04 · Financial consideration")
    h1(doc, "Same run-rate. One modest one-off cost. No development fee.")
    lead(doc, "The proposal is designed to be budget-neutral in recurring terms. Management is asked to redirect the existing $50 monthly software subscription, not to increase it.")
    h3(doc, "4.1 · Cost comparison")
    ft = table(
        doc,
        ["Cost element", "Current QBO", "Proposed bespoke", "Movement"],
        [
            ["Monthly software subscription", "$50", "$50", "Unchanged"],
            ["Annual recurring subscription", "approx. $600", "approx. $600", "Unchanged"],
            ["One-off logistics cost of development", "—", "₦500,000", "+₦500,000 · Year 1 only"],
            ["Separate development fee", "—", "₦0", "None"],
            ["Year 1 total cash cost", "$600", "$600 + ₦500,000", "One-off ₦500,000"],
            ["Year 2 onward (per year)", "$600", "$600", "Unchanged"],
        ],
        [4.9, 2.9, 4.8, 4.6], font_size=8.2, header_size=7.0, first_col_bold=True,
        row_bgs=[WHITE, "FBFAF7", WHITE, "FBFAF7", "F1F8F4", WHITE], top_bottom=55, left_right=75,
    )
    note(doc, "Dollar and Naira amounts are shown separately because the exchange rate is not fixed in this application. The subscription figures are the current QBO amount and the proposed bespoke amount as discussed at the meeting.")
    spacer(doc, 3)
    callout_row(doc, [
        ("What the ₦500,000 represents",
         "It is a one-off logistics cost of development — not a development fee. It contributes towards the coordination, travel and deployment logistics associated with the development cycle. It is not recurring and is not a charge for the software build itself. No other incremental cost is included in this application.",
         "gold"),
        ("What the same monthly spend buys",
         "• A ledger built around Sahad’s eight revenue heads\n• One audit-ready chain from journal to statement\n• No per-user licence tier in the proposed arrangement\n• A change backlog shaped by the finance team",
         "green"),
    ], widths=(8.8, 8.4), size=8.2, title_size=8.9)
    rich(doc, "No increase to the monthly subscription   ·   No separate development fee   ·   No new hardware requirement", size=8.1, text_color=GREEN_DEEP, bold=True, after=7)
    h3(doc, "4.2 · Three-year view at constant subscription rates")
    yt = table(
        doc,
        ["Period", "QBO", "Bespoke", "Difference"],
        [
            ["Year 1", "$600", "$600 + ₦500,000", "+₦500,000 one-off"],
            ["Year 2", "$600", "$600", "—"],
            ["Year 3", "$600", "$600", "—"],
            ["Three-year total", "$1,800", "$1,800 + ₦500,000", "+₦500,000 one-off"],
        ],
        [4.4, 3.3, 5.0, 4.5], font_size=8.3, header_size=7.1, first_col_bold=False,
        row_bgs=[WHITE, "FBFAF7", WHITE, "F0F7F3"], top_bottom=48, left_right=70,
    )
    # Bold the final totals row and right-align numeric columns.
    for cell in yt.rows[4].cells:
        for p in cell.paragraphs:
            for r in p.runs:
                r.font.bold = True
    for row in yt.rows[1:]:
        for c_idx in (1, 2, 3):
            row.cells[c_idx].paragraphs[0].alignment = WD_ALIGN_PARAGRAPH.RIGHT
    note(doc, "The three-year view holds the current subscription amounts constant for comparison. It excludes foreign-exchange movements, bank charges and any future changes agreed by both parties. The only incremental cash cost sought by this application is the one-time ₦500,000 logistics cost.")

    # ------------------------------------------------------------------ #
    # PAGE 7 · DELIVERY & CONTROLS
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "05 · Delivery & controls")
    h1(doc, "A controlled transition, not a leap of faith.")
    lead(doc, "The objective is to move the finance function onto the bespoke ledger without interrupting reporting or losing history. The transition is therefore phased, evidence-led and subject to sign-off at each gate.")
    callout(doc, "From MVP to live data",
            "The application demonstrated to the team is a browser-only MVP seeded with illustrative data. Before it holds live hospital records, production authentication, role-based access, audit logs, secure hosting, and tested backup and restore will be implemented and demonstrated as part of the transition before go-live.",
            tone="navy", size=8.8)
    h3(doc, "5.1 · Indicative delivery sequence")
    table(
        doc,
        ["Phase", "Focus", "Output / gate"],
        [
            ["1 · Mobilise\nWeek 1", "Confirm scope, project owner, access matrix, data fields, reporting needs and acceptance criteria.", "Signed project charter and final data request."],
            ["2 · Configure & migrate\nWeeks 2–3", "Production set-up, opening trial balance, chart, customers, suppliers, open bills and historical records; enable controls.", "Migrated workspace, control configuration and reconciliation pack."],
            ["3 · Parallel validation\nWeeks 4–5", "Run bespoke alongside QBO; compare trial balance, revenue heads, payables, bank statements and reports; resolve every difference.", "Variance report signed by the Finance Lead."],
            ["4 · Go live & handover\nWeek 6", "Role-based training, cutover, backup/restore test, hypercare; retire QBO only after Management acceptance.", "Acceptance certificate and handover pack."],
        ],
        [3.8, 7.3, 6.1], font_size=8.15, header_size=7.0, first_col_bold=True,
        row_bgs=[WHITE, "FBFAF7", WHITE, "FBFAF7"], top_bottom=50, left_right=68, after_space=2,
    )
    note(doc, "Indicative six-week programme. Final duration will be confirmed at mobilisation and depends on timely access to data, staff availability and parallel-run volume.")
    h3(doc, "5.2 · Acceptance gates before QBO is retired")
    gates = [
        "Trial balance agrees to the approved opening position",
        "Eight revenue heads reconcile to receipts and banks",
        "Bill balances agree to Accounts Payable control (2115)",
        "Bank reconciliations complete; exceptions explained",
        "Financial statements approved by the Finance Lead",
        "Roles, audit log and backup/restore tested and accepted",
        "Finance staff trained and handover pack delivered",
    ]
    for g in gates:
        add_bullet(doc, g, marker="✓", size=8.8, after=2.0, accent=GREEN)
    h3(doc, "5.3 · Principal risks and mitigations")
    table(
        doc,
        ["Risk", "Mitigation"],
        [
            ["Reporting disruption", "Run in parallel with QBO; retire QBO only after an accepted close and Management sign-off."],
            ["Migration errors", "Structured mapping, dry run, three-way checks (trial balance, revenue heads, payables) and documented variance resolution."],
            ["Low staff adoption", "Keep familiar QBO-style navigation, role-based training, quick-reference guides and named finance champions."],
            ["Security or access gaps", "Production authentication, least-privilege roles, audit logging, secure hosting and backup/restore testing before live data."],
            ["Scope drift", "A prioritised backlog and written change approval for items outside the agreed transition scope."],
        ],
        [3.7, 13.5], font_size=7.9, header_size=7.0, first_col_bold=True,
        row_bgs=[WHITE, "FBFAF7", WHITE, "FBFAF7", WHITE], top_bottom=42, left_right=68,
    )

    # ------------------------------------------------------------------ #
    # PAGE 8 · RECOMMENDATION & DECISION
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "06 · Decision requested")
    h1(doc, "The recommendation is to approve the transition.")
    lead(doc, "The case is strongest on fit and control, and the financial ask is deliberately restrained: keep the recurring subscription unchanged, meet a single logistics cost, and approve a controlled parallel implementation.")
    rec = doc.add_table(rows=1, cols=1)
    set_table_width(rec, [17.2])
    no_table_borders(rec)
    rcell = rec.cell(0, 0)
    shade(rcell, "F1F9F5")
    cell_border(rcell, "top", color_value="CBE2D5", size=6)
    cell_border(rcell, "bottom", color_value="CBE2D5", size=6)
    cell_border(rcell, "left", color_value="CBE2D5", size=6)
    cell_border(rcell, "right", color_value="CBE2D5", size=6)
    margins(rcell, 120, 120, 150, 140)
    cell_text(rcell, "Recommendation", font="Georgia", size=13, text_color=NAVY, bold=True, after=3)
    cell_text(rcell, [
        ("Approve the move from QBO to the bespoke solution on the terms in this application: ", {}),
        ("$50 per month (approximately $600 per year)", {"bold": True}),
        (", a ", {}),
        ("one-off logistics cost of development estimated at ₦500,000", {"bold": True}),
        (", and ", {}),
        ("no separate development fee", {"bold": True}),
        (". Authorise a six-week phased transition with parallel validation and require formal Management acceptance before QBO is retired.", {}),
    ], size=9.2, text_color="3D584D", first=False, after=3, line=1.12)
    cell_text(rcell, "✓  Same recurring software fee as QBO     ✓  One-off ₦500,000 logistics cost only     ✓  No separate development fee     ✓  Parallel run before QBO retirement", size=8.6, text_color=NAVY, bold=True, first=False, after=0)
    spacer(doc, 6)
    h3(doc, "6.1 · Options considered")
    ot = table(
        doc,
        ["Option", "Recurring", "One-off", "Assessment"],
        [
            ["A · Remain on QBO", "≈ $600 / year", "—", "Lower immediate change, but the revenue-head gap, seat constraints and tailoring limits remain. Not recommended."],
            ["B · Approve bespoke transition", "≈ $600 / year", "₦500,000", "Recommended. Same run-rate, purpose-built fit, no development fee and a phased, controlled delivery."],
            ["C · Defer the decision", "≈ $600 / year on QBO", "—", "Delays the one-off cost, but also delays the benefits; finance time continues on workarounds. Not recommended."],
        ],
        [4.4, 3.0, 2.1, 7.7], font_size=8.0, header_size=7.0, first_col_bold=True,
        row_bgs=[WHITE, "EEF8F3", WHITE], top_bottom=42, left_right=65,
    )
    spacer(doc, 3)
    h3(doc, "6.2 · Management decision")
    dec = doc.add_table(rows=1, cols=3)
    set_table_width(dec, [5.73, 5.73, 5.74])
    no_table_borders(dec)
    for cell, (label, hint) in zip(dec.rows[0].cells, [
        ("☐  Approved", "Proceed on the terms set out in this application."),
        ("☐  Approved with conditions", "State conditions below or on an attached memo."),
        ("☐  Deferred", "Request further information or a revised proposal."),
    ]):
        margins(cell, 80, 80, 100, 95)
        shade(cell, "FBFAF7")
        cell_border(cell, "top", color_value=LINE, size=4)
        cell_border(cell, "bottom", color_value=LINE, size=4)
        cell_border(cell, "left", color_value=LINE, size=4)
        cell_border(cell, "right", color_value=LINE, size=4)
        cell_text(cell, label, size=8.9, text_color=NAVY, bold=True, after=2)
        cell_text(cell, hint, size=7.4, text_color=MUTED, first=False, after=0)
    spacer(doc, 5)
    body(doc,
         "On approval, Asaa Royals Associates will issue a project charter within five working days. Sahad’s Finance Lead will nominate the data and process owners, and a joint kick-off will confirm the migration cut-off, access matrix and acceptance schedule.",
         size=8.9, after=7)
    h3(doc, "Approval and submission")
    st = doc.add_table(rows=5, cols=3)
    set_table_width(st, [3.1, 7.05, 7.05])
    table_borders(st, LINE, 4)
    for idx, heading in enumerate(["Confirmation", "For Sahad Hospitals Ltd — Management approval", "For Asaa Royals Associates — Submission"]):
        cell = st.cell(0, idx)
        shade(cell, NAVY)
        margins(cell, 55, 55, 75, 75)
        cell_text(cell, [(heading.upper(), {"bold": True, "color": WHITE, "size": 6.8})], size=6.8, text_color=WHITE, bold=True)
    for r_idx, label in enumerate(["Name", "Position", "Signature", "Date"], start=1):
        row = st.rows[r_idx]
        row.height = Cm(0.82)
        row.height_rule = WD_ROW_HEIGHT_RULE.AT_LEAST
        for c_idx in range(3):
            cell = row.cells[c_idx]
            margins(cell, 50, 50, 75, 75)
            if c_idx == 0:
                shade(cell, "FBFAF7")
                cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                cell_text(cell, label, size=7.8, text_color=NAVY, bold=True)
            else:
                cell_text(cell, "", size=7.8)
    spacer(doc, 3)
    rich(doc, "Respectfully submitted by Asaa Royals Associates · 22 December 2026  |  This application is private and intended for Sahad Hospitals Ltd management.", size=7.4, text_color="7A8881", after=0)

    # ------------------------------------------------------------------ #
    # PAGE 9 · APPENDIX A
    # ------------------------------------------------------------------ #
    page_break(doc)
    kicker(doc, "Appendix A · Coverage map")
    h1(doc, "What QBO offers the team — and the bespoke response.")
    lead(doc, "This map goes behind the headline comparison. It records what is already demonstrated in the working MVP, what is phased for later, and what is deliberately left outside the finance-only scope.")
    coverage = [
        ("Accounting · Client overview", "Executive dashboard: cash, collections, spend, surplus, close checklist and recent journals.", "DELIVERED"),
        ("Accounting · Books review", "Close checklist, trial balance check, AP tie-out and reconciliation controls.", "DELIVERED"),
        ("Accounting · Bank transactions", "Bank account cards, cash movement and filterable transaction register.", "DELIVERED"),
        ("Accounting · Integration transactions", "Hospital-system integration is not built in the MVP; scope can be agreed separately if finance needs automated feeds.", "OUTSIDE CURRENT SCOPE"),
        ("Accounting · Reconcile", "Current and savings account workspaces with clearing flags, statement balance and difference tracking.", "DELIVERED"),
        ("Accounting · Rules", "Bank rules for auto-coding recurring receipts and payments.", "PHASE 2"),
        ("Accounting · Chart of accounts", "114 uploaded accounts preserved + 21 tagged MVP additions; search, balance drill-down and add-account flow.", "DELIVERED"),
        ("Accounting · Recurring transactions", "Scheduled templates for rent, subscriptions, depreciation and similar entries.", "PHASE 2"),
        ("Expenses & Bills · Expense transactions", "Spend overview by category and account, monthly cost analysis and expense journals.", "DELIVERED"),
        ("Expenses & Bills · Suppliers", "Supplier directory with attributed spend, open bills and payable history.", "DELIVERED"),
        ("Expenses & Bills · Bills", "Accrual bills, part payments, payment history and automatic tie-out to Accounts Payable (2115).", "DELIVERED"),
        ("Sales & Get Paid · Overview", "Revenue dashboard, eight-head mix and monthly collections trend.", "DELIVERED"),
        ("Sales & Get Paid · Sales transactions", "Receipts register for patient, HMO, rental and grant collections.", "DELIVERED"),
        ("Sales & Get Paid · Invoices", "Patient billing and charging remain in Sahad’s hospital operating system.", "OUTSIDE CURRENT SCOPE"),
        ("Sales & Get Paid · Products & services", "Clinical catalogue belongs in operations; no finance-side sales catalogue is required for the current use case.", "OUTSIDE CURRENT SCOPE"),
        ("Customer Hub · Overview", "Customer contribution to collections and relationship summary.", "DELIVERED"),
        ("Customer Hub · Customers & leads", "HMO, corporate, self-pay and lead directory with collection attribution.", "DELIVERED"),
        ("Customer Hub · Estimate", "Not required for the core finance use case; can be revisited if a finance-side need is confirmed.", "OUTSIDE CURRENT SCOPE"),
        ("Team · Employees", "Roster with department, role and gross salary context; payroll is posted through journals, not calculated in the MVP.", "DELIVERED (ROSTER)"),
    ]
    cov = doc.add_table(rows=len(coverage) + 1, cols=3)
    set_table_width(cov, [5.35, 8.25, 3.6])
    table_borders(cov, LINE, 4)
    for idx, heading in enumerate(["QBO menu area / capability", "Bespoke response", "Status"]):
        cell = cov.cell(0, idx)
        shade(cell, NAVY)
        margins(cell, 45, 45, 65, 65)
        cell_text(cell, [(heading.upper(), {"bold": True, "color": WHITE, "size": 6.6})], size=6.6, text_color=WHITE, bold=True)
    repeat_header(cov.rows[0])
    keep_row_together(cov.rows[0])
    for r_idx, (area, response, status) in enumerate(coverage, start=1):
        row = cov.rows[r_idx]
        keep_row_together(row)
        for c_idx, text in enumerate((area, response, status)):
            cell = row.cells[c_idx]
            margins(cell, 30, 30, 62, 62)
            if r_idx % 2 == 0:
                shade(cell, "FBFAF7")
            status_color = GREEN_DEEP if status == "DELIVERED" else ("96702D" if status == "PHASE 2" else ("DELIVERED (ROSTER)" == status and GREEN_DEEP or "687B8A"))
            if c_idx == 0:
                cell_text(cell, [(text, {"bold": True, "color": NAVY, "size": 7.35})], size=7.35, bold=True)
            elif c_idx == 2:
                shade(cell, "F6FAF7")
                cell_text(cell, [(text, {"bold": True, "color": status_color, "size": 6.7})], size=6.7, text_color=status_color, bold=True)
            else:
                cell_text(cell, text, size=7.35, text_color=INK)
    spacer(doc, 5)
    rich(doc, [
        ("Delivered", {"bold": True, "color": GREEN_DEEP}), (" — working in the December 2026 MVP demonstrated to the team.  ", {}),
        ("Phase 2", {"bold": True, "color": "96702D"}), (" — recommended next increment, to be scoped after approval.  ", {}),
        ("Outside current scope", {"bold": True, "color": "687B8A"}), (" — not required for the finance-only case, or handled by hospital operations.", {}),
    ], size=7.25, text_color=MUTED, after=4, line=1.1)
    note(doc, "The QBO items listed reflect the navigation visible in Sahad’s workspace and the matters discussed at the demonstration. Nothing labelled Phase 2 or outside current scope is claimed as already delivered. The roadmap will be confirmed in the project charter.")
    rich(doc, "— End of application —", font="Georgia", size=9.5, text_color=GOLD, bold=True, align=WD_ALIGN_PARAGRAPH.CENTER, before=6, after=0)

    doc.save(OUTPUT)
    print("Wrote", OUTPUT)


if __name__ == "__main__":
    build()
