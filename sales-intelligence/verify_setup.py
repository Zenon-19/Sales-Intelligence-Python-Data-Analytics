"""Verify Step 1 setup: Python version, required folders, and config files.

Uses only the Python standard library so it can run even before installing
third-party analytics packages from requirements.txt.
"""

from __future__ import annotations

import importlib.util
from pathlib import Path
import sys

# Resolve the project root dynamically relative to this script's location.
PROJECT_ROOT = Path(__file__).resolve().parent

REQUIRED_DIRS: tuple[str, ...] = (
    "data/raw",
    "data/processed",
    "data/database",
    "src",
    "notebooks",
    "sql",
    "reports/charts",
    "reports/insights",
    "tests",
    "dashboard",
)

REQUIRED_FILES: tuple[str, ...] = (
    "requirements.txt",
    ".gitignore",
    "pyproject.toml",
    "README.md",
    "src/__init__.py",
    "tests/__init__.py",
)

ANALYTICS_PACKAGES: tuple[str, ...] = (
    "pandas",
    "numpy",
    "openpyxl",
    "matplotlib",
    "seaborn",
    "pytest",
    "streamlit",
)


def check_python_version(min_major: int = 3, min_minor: int = 10) -> bool:
    """Return True if the running Python meets the minimum required version."""
    return sys.version_info[:2] >= (min_major, min_minor)


def find_missing_paths(root: Path, relative_paths: tuple[str, ...]) -> list[str]:
    """Return a list of expected relative paths that do not exist under root."""
    return [rel for rel in relative_paths if not (root / rel).exists()]


def check_installed_packages(packages: tuple[str, ...]) -> dict[str, bool]:
    """Check whether each package name is importable in the active environment."""
    return {pkg: importlib.util.find_spec(pkg) is not None for pkg in packages}


def main() -> int:
    """Run all Step 1 checks and return exit code 0 if core setup passes."""
    print(f"Project root: {PROJECT_ROOT}")
    print(f"Python version: {sys.version.split()[0]}")

    python_ok = check_python_version()
    missing_dirs = find_missing_paths(PROJECT_ROOT, REQUIRED_DIRS)
    missing_files = find_missing_paths(PROJECT_ROOT, REQUIRED_FILES)
    packages = check_installed_packages(ANALYTICS_PACKAGES)

    print(f"\n[CHECK] Python >= 3.10: {'PASS' if python_ok else 'FAIL'}")
    print(
        f"[CHECK] Required folders ({len(REQUIRED_DIRS)}): "
        f"{'PASS' if not missing_dirs else f'FAIL - missing {missing_dirs}'}"
    )
    print(
        f"[CHECK] Required files ({len(REQUIRED_FILES)}): "
        f"{'PASS' if not missing_files else f'FAIL - missing {missing_files}'}"
    )

    print("\n[INFO] Optional check - analytics packages in current interpreter:")
    for pkg, installed in packages.items():
        status = "INSTALLED" if installed else "NOT INSTALLED (run pip install -r requirements.txt)"
        print(f"  - {pkg}: {status}")

    if not python_ok or missing_dirs or missing_files:
        return 1

    print("\nStep 1 core setup verification PASSED.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
