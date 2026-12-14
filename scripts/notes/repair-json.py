"""Repair the usual JSON slip in a file written by an agent: LaTeX backslashes written once.

Usage: python scripts/notes/repair-json.py <file>
Exit 0: the file is valid (it may have been repaired). Exit 1: still invalid, file left untouched.
Only backslashes are doubled; no text is added, removed or guessed.
"""
import json
import re
import sys

# \b \f \n \r \t are valid JSON escapes, so "\frac" parses but silently becomes a form feed + "rac"
AMBIGUOUS = (
    r"(?:beta|bar|begin|big|Big|bigg|binom|bmod|boxed|bot|bullet|because|"
    r"frac|forall|flat|"
    r"neq|ne|nu|nabla|not|notin|neg|nmid|nparallel|"
    r"right|rightarrow|rightleftharpoons|rho|rangle|rceil|rfloor|rm|"
    r"text|textbf|textit|theta|tan|tau|times|to|tfrac|therefore|triangle|tilde|top)(?![a-zA-Z])"
)
SLIP = re.compile(r'(?<!\\)((?:\\\\)*)\\(?=(?:[^"\\/bfnrtu]|u(?![0-9a-fA-F]{4})|' + AMBIGUOUS + "))")


def repair(text: str) -> tuple[str, int]:
    return SLIP.subn(lambda m: m.group(1) + "\\\\", text)


def main():
    path = sys.argv[1]
    text = open(path, encoding="utf-8", newline="").read()
    try:
        json.loads(text)
        return
    except json.JSONDecodeError as e:
        first = e
    fixed, n = repair(text)
    try:
        json.loads(fixed)
    except json.JSONDecodeError as e:
        sys.exit(f"not repairable: {first} (after doubling {n} backslashes: {e})")
    open(path, "w", encoding="utf-8", newline="").write(fixed)
    print(f"repaired: doubled {n} backslashes")


if __name__ == "__main__":
    main()
