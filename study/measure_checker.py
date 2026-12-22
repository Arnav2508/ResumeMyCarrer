"""How many false claims does our checker catch? Compares it with the true/false labels in claims.json.

Run from the project folder: backend\\.venv\\Scripts\\python.exe study\\measure_checker.py
"""
import json
import sys
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE.parent / "backend"))

from checker import find_problem  # noqa: E402
from matcher import find_skills  # noqa: E402


def main():
    caught, missed, passed, wrongly_flagged = [], [], [], []
    for group in json.loads((HERE / "claims.json").read_text(encoding="utf-8")):
        source = {"text": group["source"], "skills": set(find_skills(group["source"]))}
        for claim, is_true in group["claims"]:
            problem = find_problem(claim, [source])
            if is_true:
                (wrongly_flagged if problem else passed).append((claim, problem))
            else:
                (caught if problem else missed).append((claim, problem))

    false_claims, true_claims = len(caught) + len(missed), len(passed) + len(wrongly_flagged)
    flagged = len(caught) + len(wrongly_flagged)
    print(f"False claims caught (recall):     {len(caught)} of {false_claims} = {len(caught) / false_claims:.0%}")
    print(f"Flags that were right (precision): {len(caught)} of {flagged} = {len(caught) / flagged:.0%}")
    print(f"True claims wrongly flagged:      {len(wrongly_flagged)} of {true_claims}")
    print("\nFalse claims we missed:")
    for claim, _ in missed:
        print(f"  - {claim}")
    print("\nTrue claims we wrongly flagged:")
    for claim, problem in wrongly_flagged:
        print(f"  - {claim} ({problem})")


main()
