#!/usr/bin/env python3
"""Append the German letters to the baked Latin atlases, leaving every existing glyph as it is.

Needs Pillow and a variable Ubuntu or Ubuntu Sans font (Ubuntu Font Licence 1.0):

  python kit/tools/add_german_glyphs.py path/to/UbuntuSans[wdth,wght].ttf
"""
import base64
import json
import os
import sys
import zlib

import bake_fonts

GERMAN = 'äöüÄÖÜß'
CACHE_KEY = 'latin-it-de-1'  # a new key, so the renderer does not reuse the old texture


def append(atlas, fname, var):
    glyphs = atlas['glyphs']
    chars = ''.join(c for c in GERMAN if str(ord(c)) not in glyphs)
    if not chars:
        return 0
    extra = bake_fonts.bake(fname, var, atlas['size'], chars)
    assert extra['atlasW'] == atlas['atlasW']
    top = atlas['atlasH']
    alpha = zlib.decompress(base64.b64decode(atlas['alpha'])) + zlib.decompress(base64.b64decode(extra['alpha']))
    for code, g in extra['glyphs'].items():
        glyphs[str(code)] = [g[0], g[1] + top] + list(g[2:])
    atlas['atlasH'] = top + extra['atlasH']
    assert len(alpha) == atlas['atlasW'] * atlas['atlasH']
    atlas['alpha'] = base64.b64encode(zlib.compress(alpha, 9)).decode()
    return len(chars)


def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    font = os.path.abspath(sys.argv[1])
    for family in ('label', 'bold', 'num', 'light'):
        path = os.path.join(bake_fonts.OUT, family + '.json')
        with open(path, encoding='utf-8') as f:
            data = json.load(f)
        var = bake_fonts.FAMILIES[family][1]
        added = {}
        for atlas in data['sizes']:
            if '65' in atlas['glyphs'] and '97' in atlas['glyphs']:  # text sizes; the others hold digits and units
                added[atlas['size']] = append(atlas, font, var)
        if any(added.values()):
            data['cacheKey'] = CACHE_KEY
            with open(path, 'w', encoding='utf-8', newline='\n') as f:
                json.dump(data, f, separators=(',', ':'))
        print(family, added)


if __name__ == '__main__':
    main()
