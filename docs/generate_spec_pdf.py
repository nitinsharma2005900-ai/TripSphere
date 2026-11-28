"""Regenerate the existing technical specification from measured verification evidence."""
from pathlib import Path
import json
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT
from xml.sax.saxutils import escape
root = Path(__file__).resolve().parent.parent
styles = getSampleStyleSheet()
story = [Paragraph("TripSphere - Technical Specification and Verification", styles["Title"]), Spacer(1, 14)]
source = root / "docs/verification/REPORT.md"
text = source.read_text(encoding="utf-8") if source.exists() else (root / "README.md").read_text(encoding="utf-8")
for line in text.splitlines():
    if line.strip():
        style = styles["Heading2"] if line.startswith("#") else styles["BodyText"]
        story.append(Paragraph(escape(line.lstrip("# ")), style))
        story.append(Spacer(1, 5))
SimpleDocTemplate(str(root / "docs/TripSphere_Technical_Specification.pdf"), title="TripSphere verified implementation", author="TripSphere Engineering").build(story)
print("Technical specification PDF updated.")
