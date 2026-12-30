"""Offline integrity checks for the extracted RawTalk website. No network required."""
from hashlib import sha256
from html.parser import HTMLParser
from io import BytesIO
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
import re
import struct


class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.targets = set()
        self.files = set()
        self.downloads = set()
        self.screens = set()
        self.h1 = 0

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "h1":
            self.h1 += 1
        if tag == "img":
            assert {"alt", "width", "height"} <= a.keys(), a
        if tag == "button":
            assert a.get("aria-label"), a
        if "id" in a:
            assert a["id"] not in self.ids, a["id"]
            self.ids.add(a["id"])
        for key in ("aria-labelledby", "aria-controls"):
            self.targets.update(a.get(key, "").split())
        if "data-image" in a:
            assert a.get("data-alt")
            self.screens.add(a["data-image"])
        if tag == "link" and a.get("rel") == "canonical":
            assert a["href"] == "https://razee4315.github.io/RawTalk/"
            return
        for key in ("href", "src", "srcset"):
            if key not in a:
                continue
            path = a[key]
            if path.startswith("#"):
                self.targets.add(path[1:])
            else:
                assert ":" not in path and not path.startswith("/"), path
                assert ".." not in PurePosixPath(path).parts, path
                self.files.add(path)
                if "download" in a:
                    self.downloads.add(path)


def validate(read):
    page = Document()
    page.feed(read("index.html").decode("utf-8"))
    page.close()
    assert page.h1 == 1
    assert page.targets <= page.ids, page.targets - page.ids
    assert page.screens == {"home", "waiting", "join", "chat"}
    css = read("site.css").decode("utf-8")
    assert "prefers-reduced-motion" in css
    assert "@import" not in css
    assert "prefers-reduced-motion" in read("site.js").decode("utf-8")
    for name in page.files | {"assets/geist.woff2", "assets/Geist-LICENSE.txt"}:
        assert read(name), name
    assert read("assets/geist.woff2").startswith(b"wOF2")
    for picture in ("dawn", "dawn-mobile"):
        data = read("assets/" + picture + ".webp")
        assert data[:4] == b"RIFF" and data[8:12] == b"WEBP"
        assert struct.unpack("<I", data[4:8])[0] + 8 == len(data)
    dimensions = {}
    for screen in page.screens:
        dimensions[screen] = (900, 700)
        dimensions[screen + "-compact"] = (480, 520)
    for name, size in dimensions.items():
        data = read("assets/" + name + ".png")
        assert data.startswith(b"\x89PNG\r\n\x1a\n") and data[-8:-4] == b"IEND", name
        assert struct.unpack(">II", data[16:24]) == size, name
    print("PASS: headings, labels, local references, font and", len(dimensions), "app screenshots plus two WebP landscapes")
    hashes = {}
    for line in read("downloads/SHA256SUMS.txt").decode("ascii").splitlines():
        digest, name = line.split("  ", 1)
        assert re.fullmatch("[0-9a-f]{64}", digest)
        assert re.fullmatch(r"RawTalk[-_.a-zA-Z0-9]+", name)
        hashes["downloads/" + name] = digest
    assert len(hashes) == 3
    assert set(hashes) | {"downloads/SHA256SUMS.txt"} == page.downloads
    assert {PurePosixPath(name).suffix for name in hashes} == {".zip", ".exe", ".msi"}
    for name, digest in sorted(hashes.items()):
        payload = read(name)
        assert sha256(payload).hexdigest() == digest, name
        if name.endswith(".zip"):
            with ZipFile(BytesIO(payload)) as archive:
                assert archive.testzip() is None
                assert any(Path(p).name == "RawTalk.exe" for p in archive.namelist())
        print("PASS:", name, len(payload), "bytes", digest)


if __name__ == "__main__":
    directory = Path(__file__).resolve().parent
    validate(lambda name: (directory / name).read_bytes())
