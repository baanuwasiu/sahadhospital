"""Convert the supplied Sahad QBO chart of accounts into typed app data.

Run with the Python bundled with DSH:
  python scripts/import-coa.py "<path to Sahad CoA Upload.xlsx>"
The workbook is only read; no source file is changed.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import openpyxl


def main() -> None:
    source = Path(
        sys.argv[1]
        if len(sys.argv) > 1
        else r"C:\Users\Guardian Angels\Desktop\Sahad Hospital\Sahad CoA Upload.xlsx"
    )
    workbook = openpyxl.load_workbook(source, data_only=True)
    sheet = workbook["COA"]
    rows: list[dict[str, str]] = []
    seen: set[str] = set()

    for raw in sheet.iter_rows(min_row=2, values_only=True):
        code, name, account_type, detail_type = raw[:4]
        if code is None or name is None or account_type is None:
            continue
        code_text = str(code).strip()
        if code_text in seen:
            raise ValueError(f"Duplicate account code in source workbook: {code_text}")
        seen.add(code_text)
        rows.append(
            {
                "code": code_text,
                "name": str(name).strip(),
                "type": str(account_type).strip(),
                "detailType": str(detail_type).strip(),
            }
        )

    if len(rows) < 100:
        raise ValueError(f"Expected the full Sahad CoA, found only {len(rows)} rows")

    destination = Path(__file__).resolve().parents[1] / "src" / "data" / "coa.ts"
    lines = [
        "// Generated from Sahad CoA Upload.xlsx — sheet: COA.",
        "// The workbook remains the source of truth for these 114 imported accounts.",
        "import type { AccountType } from \"../types\";",
        "",
        "export interface SourceAccount {",
        "  code: string;",
        "  name: string;",
        "  type: AccountType;",
        "  detailType: string;",
        "}",
        "",
        f"export const SOURCE_ACCOUNT_COUNT = {len(rows)};",
        "",
        "export const ORIGINAL_COA: SourceAccount[] = [",
    ]
    for row in rows:
        lines.append(f"  {json.dumps(row, ensure_ascii=False)},")
    lines += ["];", ""]
    destination.write_text("\n".join(lines), encoding="utf-8")
    print(f"Wrote {len(rows)} accounts to {destination}")


if __name__ == "__main__":
    main()
