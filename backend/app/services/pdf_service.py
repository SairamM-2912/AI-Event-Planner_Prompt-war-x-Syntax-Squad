from io import BytesIO
from typing import List

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.models import AuditReport, Budget, ChecklistItem, Event, Schedule, Task


def generate_event_pdf(
    event: Event,
    tasks: List[Task],
    schedules: List[Schedule],
    budgets: List[Budget],
    checklist_items: List[ChecklistItem],
    audits: List[AuditReport],
) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=0.6 * inch,
        rightMargin=0.6 * inch,
        topMargin=0.6 * inch,
        bottomMargin=0.6 * inch,
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "EventTitle",
        parent=styles["Heading1"],
        fontSize=20,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=6,
    )
    h2_style = ParagraphStyle(
        "SectionHeading",
        parent=styles["Heading2"],
        fontSize=13,
        textColor=colors.HexColor("#1e293b"),
        spaceBefore=14,
        spaceAfter=6,
    )
    body_style = styles["Normal"]

    elements = []
    elements.append(Paragraph(f"Agent Trio Event Plan: {event.event_name}", title_style))
    elements.append(
        Paragraph(
            f"Category: {event.event_category} | Format: {event.format} | "
            f"Attendees: {event.attendee_count} | Budget: {float(event.budget or 0):,.2f} {event.currency}",
            body_style,
        )
    )
    elements.append(
        Paragraph(
            f"Status: {event.status} | AI Validation: {event.ai_validation_status} | "
            f"Approval: {event.user_approval_status}",
            body_style,
        )
    )
    elements.append(Spacer(1, 10))
    elements.append(Paragraph(event.description or "", body_style))

    def _table(data, col_widths):
        t = Table(data, colWidths=col_widths, repeatRows=1)
        t.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                    ("FONTSIZE", (0, 0), (-1, -1), 8.5),
                    ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#f8fafc")]),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ("PADDING", (0, 0), (-1, -1), 5),
                ]
            )
        )
        return t

    # Schedule
    elements.append(Paragraph("Event Schedule", h2_style))
    if schedules:
        sched_rows = [["Title", "Start", "End", "Duration (m)", "Status"]]
        for s in schedules:
            sched_rows.append(
                [
                    s.title[:45],
                    s.start_time.strftime("%Y-%m-%d %H:%M"),
                    s.end_time.strftime("%Y-%m-%d %H:%M"),
                    str(s.duration),
                    s.status,
                ]
            )
        elements.append(_table(sched_rows, [2.4 * inch, 1.4 * inch, 1.4 * inch, 0.9 * inch, 1.0 * inch]))
    else:
        elements.append(Paragraph("No schedule entries recorded.", body_style))

    # Budget
    elements.append(Paragraph("Budget Breakdown", h2_style))
    if budgets:
        budget_rows = [["Category", "Item", "Estimated", "Actual", "Contingency"]]
        total_est = 0.0
        total_act = 0.0
        for b in budgets:
            est = float(b.estimated_amount or 0)
            act = float(b.actual_amount or 0)
            total_est += est
            total_act += act
            budget_rows.append(
                [
                    b.category[:24],
                    b.item_name[:36],
                    f"{est:,.2f}",
                    f"{act:,.2f}",
                    "Yes" if b.is_contingency else "No",
                ]
            )
        budget_rows.append(["TOTAL", "", f"{total_est:,.2f}", f"{total_act:,.2f}", ""])
        elements.append(_table(budget_rows, [1.5 * inch, 2.5 * inch, 1.1 * inch, 1.1 * inch, 0.9 * inch]))
    else:
        elements.append(Paragraph("No budget items recorded.", body_style))

    # Checklist
    elements.append(Paragraph("Operational Checklist", h2_style))
    if checklist_items:
        chk_rows = [["Item", "Priority", "Owner", "Status"]]
        for c in checklist_items:
            chk_rows.append(
                [
                    c.title[:50],
                    c.priority,
                    (c.assigned_to or "Unassigned")[:20],
                    c.status,
                ]
            )
        elements.append(_table(chk_rows, [3.3 * inch, 1.0 * inch, 1.6 * inch, 1.2 * inch]))
    else:
        elements.append(Paragraph("No checklist items recorded.", body_style))

    # Audit Summary
    elements.append(Paragraph("Devil's Advocate Audit Summary", h2_style))
    if audits:
        audit_rows = [["ID", "Severity", "Component", "Finding", "Status"]]
        for a in audits:
            audit_rows.append(
                [
                    a.finding_id[:14],
                    a.severity,
                    a.affected_component[:18],
                    a.finding[:55],
                    a.correction_status,
                ]
            )
        elements.append(_table(audit_rows, [0.9 * inch, 0.8 * inch, 1.1 * inch, 3.2 * inch, 1.1 * inch]))
    else:
        elements.append(Paragraph("No audit findings recorded.", body_style))

    doc.build(elements)
    return buffer.getvalue()
