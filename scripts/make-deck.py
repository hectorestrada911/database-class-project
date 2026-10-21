"""Builds docs/Leadline-Presentation.pptx, the 10-minute CS 514 deck.

    python3 scripts/make-deck.py
"""
from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN
from pptx.util import Emu, Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "public" / "img" / "screens"
OUT = ROOT / "docs" / "Leadline-Presentation.pptx"

# Violet-black ground, violet for the product, coral for the human part.
# Dark, but the hue is obvious. No green.
BG = RGBColor(0x0B, 0x09, 0x12)
INK = RGBColor(0xF4, 0xF1, 0xFA)
SOFT = RGBColor(0xC4, 0xBD, 0xD6)
MUTED = RGBColor(0x8A, 0x82, 0xA3)
LINE = RGBColor(0x3A, 0x32, 0x52)
CARD = RGBColor(0x16, 0x12, 0x22)
FOREST = RGBColor(0x8B, 0x6C, 0xFF)
CREAM = RGBColor(0xF7, 0xF4, 0xFF)
MINT = RGBColor(0xDD, 0xD6, 0xF5)
GOLD = RGBColor(0xFF, 0x8A, 0x78)
CLAY = RGBColor(0xFF, 0x8A, 0x78)
CLAY_WASH = RGBColor(0x24, 0x16, 0x2C)
TEXT = INK
FONT = "Inter"

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
W, H = prs.slide_width, prs.slide_height
MARGIN = Inches(0.9)


def slide(notes="", forest=False):
    s = prs.slides.add_slide(prs.slide_layouts[6])
    s.background.fill.solid()
    s.background.fill.fore_color.rgb = BG
    rail = s.shapes.add_shape(1, 0, 0, Inches(0.16), H)
    rail.fill.solid()
    rail.fill.fore_color.rgb = GOLD if forest else FOREST
    rail.line.fill.background()
    rail.shadow.inherit = False
    if notes:
        s.notes_slide.notes_text_frame.text = notes
    return s


def text(s, x, y, w, h, value, size=18, color=TEXT, bold=False, align=PP_ALIGN.LEFT, spacing=1.15):
    box = s.shapes.add_textbox(x, y, w, h)
    tf = box.text_frame
    tf.word_wrap = True
    tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0
    lines = value if isinstance(value, list) else [value]
    for i, line in enumerate(lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        p.alignment = align
        p.line_spacing = spacing
        run = p.add_run()
        run.text = line
        run.font.name = FONT
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.color.rgb = color
    return box


def label(s, value, y=Inches(0.75), color=FOREST):
    text(s, MARGIN, y, Inches(8), Inches(0.4), value, size=13, color=color, bold=True)


def footer(s, n, color=MUTED):
    text(s, MARGIN, H - Inches(0.6), Inches(6), Inches(0.3), "Leadline · CS 514", size=10, color=color)
    text(s, W - MARGIN - Inches(1), H - Inches(0.6), Inches(1), Inches(0.3), str(n), size=10, color=color, align=PP_ALIGN.RIGHT)


def accent_bar(s, x, y, w=Inches(1.15), color=GOLD):
    bar = s.shapes.add_shape(1, x, y, w, Pt(3))
    bar.fill.solid()
    bar.fill.fore_color.rgb = color
    bar.line.fill.background()
    bar.shadow.inherit = False
    return bar


def rule(s, y):
    ln = s.shapes.add_connector(1, MARGIN, y, W - MARGIN, y)
    ln.line.color.rgb = LINE
    ln.line.width = Pt(0.75)


def card(s, x, y, w, h, fill=CARD, line=LINE):
    r = s.shapes.add_shape(1, x, y, w, h)
    r.fill.solid()
    r.fill.fore_color.rgb = fill
    r.line.color.rgb = line
    r.line.width = Pt(0.75)
    r.shadow.inherit = False
    return r


def image(s, path, x, y, w):
    if path.exists():
        pic = s.shapes.add_picture(str(path), x, y, width=w)
        pic.line.color.rgb = LINE
        pic.line.width = Pt(0.75)
        return pic


n = 0

# 1. Title
n += 1
s = slide("Open with the one-line idea. Leadline helps people skip the applicant pile by reaching a real person at the company.")
text(s, MARGIN, Inches(1.9), Inches(11.2), Inches(1.5), "Skip the applicant pile.", size=60, color=CREAM)
accent_bar(s, MARGIN, Inches(3.45), w=Inches(1.4), color=GOLD)
text(s, MARGIN, Inches(3.75), Inches(9.5), Inches(1.1),
     "Jobs posted today. The person who should hear from you.\nA note written for them.",
     size=22, color=SOFT)
points = [("Jobs", FOREST), ("The person", GOLD), ("The note", FOREST)]
for i, (label_text, col) in enumerate(points):
    x = MARGIN + i * Inches(3.3)
    text(s, x, Inches(5.35), Inches(3), Inches(0.3), f"0{i + 1}", size=13, color=col, bold=True)
    text(s, x, Inches(5.65), Inches(3), Inches(0.4), label_text, size=20, color=CREAM)
text(s, MARGIN, Inches(6.45), Inches(11), Inches(0.35), "Hector Estrada  ·  Miguel  ·  Mark Guggenheim", size=14, color=SOFT)
text(s, MARGIN, Inches(6.8), Inches(11), Inches(0.3), "SDSU CS 514  ·  Final Database Product  ·  Phase 1", size=12, color=MUTED)

# 2. Context
n += 1
s = slide("Everyone in this room has done this. Find a job, upload a resume, click apply, hear nothing. Ask: who has heard back from most of their applications?")
label(s, "The everyday experience")
text(s, MARGIN, Inches(1.4), Inches(11.5), Inches(2.4),
     "You apply to dozens of jobs.\nYou hear back from almost none.", size=48, spacing=1.05)
text(s, MARGIN, Inches(4.3), Inches(10), Inches(1.5),
     "Not because you're unqualified. Because your application arrives late, gets filtered by software, and no person ever looks at it.",
     size=22, color=SOFT)
footer(s, n)

# 3. Why it happens
n += 1
s = slide("Three reasons. Each one is a different thing we fix.")
label(s, "Why it happens")
cols = [
    ("You find jobs late", "Most people see a posting days after it went up, when hundreds have already applied."),
    ("Software reads first", "Applications go into tracking systems that rank and filter before a human sees them."),
    ("Nobody knows your name", "Without a person at the company, your application is one row in a long list."),
]
cw = (W - 2 * MARGIN - Inches(0.6)) / 3
for i, (t, b) in enumerate(cols):
    x = MARGIN + i * (cw + Inches(0.3))
    card(s, x, Inches(1.7), cw, Inches(3.6), fill=CLAY_WASH, line=RGBColor(0x5A, 0x38, 0x58))
    text(s, x + Inches(0.4), Inches(2.1), cw - Inches(0.8), Inches(0.4), f"0{i + 1}", size=14, color=CLAY)
    text(s, x + Inches(0.4), Inches(2.6), cw - Inches(0.8), Inches(1), t, size=26)
    text(s, x + Inches(0.4), Inches(3.6), cw - Inches(0.8), Inches(1.6), b, size=16, color=SOFT)
footer(s, n)

# 4. What works
n += 1
s = slide("The people who get interviews usually did one extra thing: they talked to someone. A recruiter, an engineer on the team, or someone from their school.")
label(s, "What actually works")
text(s, MARGIN, Inches(1.5), Inches(11.5), Inches(2.4),
     "A short note to the right person\nbeats a hundred cold applications.", size=46, spacing=1.05, color=FOREST)
text(s, MARGIN, Inches(4.2), Inches(10.5), Inches(1.6),
     "But doing it for every job takes hours: find the posting early, figure out who to contact, find them, and write something worth reading.",
     size=22, color=SOFT)
footer(s, n)

# 5. Leadline
n += 1
s = slide("Leadline does those hours of work in seconds. Type a role or upload a resume, and you get three things.")
label(s, "Leadline")
text(s, MARGIN, Inches(1.3), Inches(11), Inches(1), "Type a role. Get three things back.", size=40)
items = [
    ("Fresh jobs", "Posted in the last day, ranked against your resume."),
    ("The right person", "Recruiter, hiring manager, a peer on the team, or an alum, with the search opened for you."),
    ("The message", "A short note written for that person and that job, ready to send."),
]
for i, (t, b) in enumerate(items):
    y = Inches(2.7) + i * Inches(1.2)
    rule(s, y)
    text(s, MARGIN, y + Inches(0.3), Inches(3.5), Inches(0.6), t, size=24, color=FOREST)
    text(s, MARGIN + Inches(3.8), y + Inches(0.35), Inches(7.6), Inches(0.8), b, size=18, color=SOFT)
footer(s, n)

# 6. How it looks
n += 1
s = slide("Show the live product here if possible. Home page: one search box and a live feed of jobs that were just posted.")
label(s, "How it looks")
text(s, MARGIN, Inches(1.2), Inches(5), Inches(1.2), "One box.\nThat's the whole start.", size=34, spacing=1.05)
text(s, MARGIN, Inches(2.9), Inches(4.4), Inches(2.5),
     "Below it, a live list of jobs posted in the last few hours, pulled straight from our database.",
     size=17, color=SOFT)
image(s, SHOTS / "home.png", Inches(6.1), Inches(1.2), Inches(6.3))
footer(s, n)

# 7. The flow
n += 1
s = slide("Walk through the happy path: search, open a job, pick who to reach, copy the message, mark it sent.")
label(s, "The happy path")
steps = ["Search a role", "Open a job", "Pick a person", "Send the note", "Track replies"]
sw = (W - 2 * MARGIN) / len(steps)
for i, t in enumerate(steps):
    x = MARGIN + i * sw
    text(s, x, Inches(1.3), sw - Inches(0.2), Inches(0.4), f"{i + 1}", size=14, color=FOREST)
    text(s, x, Inches(1.7), sw - Inches(0.2), Inches(0.6), t, size=20)
image(s, SHOTS / "finder.png", MARGIN, Inches(2.7), Inches(5.6))
image(s, SHOTS / "people.png", MARGIN + Inches(5.9), Inches(2.7), Inches(5.6))
footer(s, n)

# 8. Why the database matters
n += 1
s = slide("This is a database class, so keep it simple: the database is the brain. It stores every job, ranks them, and remembers every message. The numbers are real, measured today.")
label(s, "The database is the product")
stats = [("9,036", "open US jobs"), ("445", "companies, refreshed automatically"), ("~1.6 s", "to rank a search"), ("30×", "faster with the right index")]
sw = (W - 2 * MARGIN) / 4
for i, (v, l) in enumerate(stats):
    x = MARGIN + i * sw
    text(s, x, Inches(1.6), sw - Inches(0.3), Inches(1), v, size=50, color=FOREST)
    text(s, x, Inches(2.75), sw - Inches(0.3), Inches(0.8), l, size=16, color=SOFT)
rule(s, Inches(4.0))
text(s, MARGIN, Inches(4.35), Inches(11.4), Inches(2),
     "One PostgreSQL database holds jobs, skills, people, messages and your pipeline. It does the ranking itself, keeps your data private to you, and logs every step automatically.",
     size=20, color=SOFT)
footer(s, n)

# 9. Trust
n += 1
s = slide("Trust matters for anything that touches your career. We made three firm choices.")
label(s, "Built to be trusted")
rows = [
    ("We never invent people.", "Leadline tells you who to look for and opens the search. You pick the real person."),
    ("Every job is real and current.", "Pulled from company career pages. Old postings drop out on their own."),
    ("Your data stays yours.", "No email or password. Only your private key can read your workspace."),
]
for i, (t, b) in enumerate(rows):
    y = Inches(1.6) + i * Inches(1.5)
    rule(s, y)
    text(s, MARGIN, y + Inches(0.35), Inches(5), Inches(0.8), t, size=24, color=FOREST)
    text(s, MARGIN + Inches(5.4), y + Inches(0.4), Inches(6), Inches(1), b, size=18, color=SOFT)
footer(s, n)

# 10. Business
n += 1
s = slide("Would people pay? Students already pay for resume reviews and premium job boards. Career centers pay to place graduates. Pricing is simple.")
label(s, "Why people would pay")
tiers = [("Free", "$0", "Try it. A few searches a day."), ("Pro", "$12 / month", "Unlimited searches, match scores, email drafts, reply tracking."), ("Campus", "$4 / student", "Career centers buy it for every graduating student.")]
tw = (W - 2 * MARGIN - Inches(0.6)) / 3
for i, (name, price, note) in enumerate(tiers):
    x = MARGIN + i * (tw + Inches(0.3))
    pro = name == "Pro"
    card(s, x, Inches(1.6), tw, Inches(3.4), fill=FOREST if pro else CARD, line=FOREST if pro else LINE)
    text(s, x + Inches(0.4), Inches(1.95), tw, Inches(0.5), name, size=18, color=GOLD if pro else SOFT)
    text(s, x + Inches(0.4), Inches(2.5), tw, Inches(0.9), price, size=36, color=CREAM if pro else INK)
    text(s, x + Inches(0.4), Inches(3.5), tw - Inches(0.8), Inches(1.4), note, size=16, color=MINT if pro else SOFT)
text(s, MARGIN, Inches(5.4), Inches(11.4), Inches(0.8),
     "One interview is worth far more than a month of Pro.", size=20, color=FOREST)
footer(s, n)

# 11. Next + close
n += 1
s = slide("Close with what's next and invite questions. Offer to show the live product.", forest=True)
label(s, "What's next", color=GOLD)
nxt = ["Pilot with SDSU students and measure reply rates.", "Add more job sources so every company is covered.", "Job alerts the moment a good match is posted."]
for i, t in enumerate(nxt):
    text(s, MARGIN, Inches(1.4) + i * Inches(0.7), Inches(11), Inches(0.6), f"{i + 1}.  {t}", size=22, color=CREAM)
rule(s, Inches(4.0))
text(s, MARGIN, Inches(4.5), Inches(11), Inches(1), "Thank you.", size=54, color=CREAM)
text(s, MARGIN, Inches(5.6), Inches(11), Inches(0.5), "github.com/hectorestrada911/database-class-project", size=16, color=MINT)
footer(s, n, MINT)

OUT.parent.mkdir(exist_ok=True)
prs.save(OUT)
print(f"wrote {OUT} ({n} slides)")
