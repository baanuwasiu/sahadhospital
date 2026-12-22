"""Stamp authorship and subject metadata on the Chrome-printed application PDF."""

from pathlib import Path

from pypdf import PdfReader, PdfWriter


pdf_path = Path(__file__).resolve().parents[1] / "Sahad-Bespoke-Accounting-Application.pdf"
reader = PdfReader(pdf_path)
writer = PdfWriter()
for page in reader.pages:
    writer.add_page(page)
writer.add_metadata(
    {
        "/Title": "Application for Management Approval — Bespoke Accounting Solution for Sahad Hospitals Ltd",
        "/Author": "Asaa Royals Associates",
        "/Subject": "Proposal to transition Sahad Hospitals Ltd from QuickBooks Online to a bespoke accounting solution",
        "/Keywords": "Sahad Hospitals, Asaa Royals Associates, bespoke accounting, QBO, management application",
        "/Creator": "Asaa Royals Associates",
    }
)
temp_path = pdf_path.with_suffix(".finalizing.pdf")
with temp_path.open("wb") as handle:
    writer.write(handle)
temp_path.replace(pdf_path)
print(f"Finalized metadata on {pdf_path}")
