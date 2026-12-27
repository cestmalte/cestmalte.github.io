"""Puts a new version of Travel Atlas at /explore/ and keeps the one before it at its own address.
The new version is built in a folder of its own first (a copy of explore/, say v0.17/).

    python3 release.py v0.17

- explore/ (say v0.16) moves to /v0.16/, where it can still be opened: hidden from search engines
- v0.17/ moves to explore/, and /v0.17/ becomes a page that leads to /explore/, keeping ?… and #…
Afterwards: test both addresses, commit."""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent
LIVE = ROOT / "explore"

def number(folder):
    """The version number shown in Settings, e.g. 0.16.9"""
    return re.search(r"Travel Atlas v(\d+\.\d+\.\d+)", (folder / "js/settings.js").read_text()).group(1)

def change(path, pattern, new):
    text, n = re.subn(pattern, lambda m: new, path.read_text(), count=1)
    if n != 1:
        sys.exit(f"{path}: {pattern} not found")
    path.write_text(text)

if len(sys.argv) != 2 or not re.fullmatch(r"v\d+\.\d+", sys.argv[1]):
    sys.exit(__doc__)
new = ROOT / sys.argv[1]
old = ROOT / ("v" + ".".join(number(LIVE).split(".")[:2]))
if new == old or not (new / "js/settings.js").exists():
    sys.exit(f"{new.name}/ must hold a version newer than {old.name}")
if "v" + ".".join(number(new).split(".")[:2]) != new.name:
    sys.exit(f"{new.name}/js/settings.js still says v{number(new)}")
if (old / "js").exists():
    sys.exit(f"{old.name}/ already holds a whole version")

redirect = (old / "index.html").read_text().replace(old.name, new.name)
clean_up = (old / "sw.js").read_text().replace(old.name, new.name)
shutil.rmtree(old)
LIVE.rename(old)
new.rename(LIVE)
new.mkdir()
(new / "index.html").write_text(redirect)
(new / "sw.js").write_text(clean_up)

# the old version: not in search results
page = old / "index.html"
if 'content="noindex"' not in page.read_text():
    change(page, r'  <link rel="canonical"[^>]*>', '  <meta name="robots" content="noindex">')

# the new version
page = LIVE / "index.html"
page.write_text(page.read_text().replace('  <meta name="robots" content="noindex">\n', ""))
if 'rel="canonical"' not in page.read_text():
    change(page, r"</title>", '</title>\n  <link rel="canonical" href="https://cestmalte.eu/explore/">')
change(LIVE / "sw.js", r'const VERSION = "[^"]*"', f'const VERSION = "{number(LIVE)}"')
print(f"/explore/ is now v{number(LIVE)}; v{number(old)} is at /{old.name}/")
