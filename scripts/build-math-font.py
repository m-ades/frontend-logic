import glob
import html
import os
import re
import sys

from fontTools import subset
from fontTools.ttLib import TTFont

if len(sys.argv) != 3:
    sys.exit('usage: python3 scripts/build-math-font.py path/to/latinmodern-math.otf path/to/STIXTwoMath-Regular.otf')

root = os.path.join(os.path.dirname(__file__), '..')
fonts = os.path.join(root, 'src/components/textbook/fonts')

# roundhand script letters the html edition sets with mathrsfs plus the modal diamond
SCRIPT = set(range(0x1D49C, 0x1D4D0)) | {0x210A, 0x210B, 0x2110, 0x2112, 0x211B, 0x212C, 0x212F, 0x2130, 0x2131, 0x2133, 0x2134, 0x25C7}

# every character the imported chapters use in math plus common math blocks for later editions
used = set()
for page in glob.glob(os.path.join(root, 'public/textbook-assets/*.html')):
    for math in re.findall(r'<math\b.*?</math>', open(page, encoding='utf-8').read(), re.S):
        used.update(ord(c) for c in html.unescape(re.sub(r'<[^>]+>', '', math)) if not c.isspace())
blocks = [(0x20, 0x7E), (0x370, 0x3FF), (0x2100, 0x214F), (0x2190, 0x21FF), (0x2200, 0x22FF), (0x27E6, 0x27EF)]
core = (used | {u for start, end in blocks for u in range(start, end + 1)}) - SCRIPT


def remap_glyphs(font, unicodes, stylistic_set, overrides):
    """point the cmap at a stylistic set's glyphs and any overrides so they show without font features"""
    swaps = {}
    gsub = font['GSUB'].table
    for record in gsub.FeatureList.FeatureRecord:
        if record.FeatureTag != stylistic_set:
            continue
        for index in record.Feature.LookupListIndex:
            for table in gsub.LookupList.Lookup[index].SubTable:
                table = getattr(table, 'ExtSubTable', table)
                swaps.update(getattr(table, 'mapping', None) or {})
    for cmap in font['cmap'].tables:
        if cmap.isUnicode() and cmap.format != 14:
            for code in unicodes & cmap.cmap.keys():
                cmap.cmap[code] = overrides.get(code, swaps.get(cmap.cmap[code], cmap.cmap[code]))


def build(source, unicodes, family, postscript, description, out, features, stylistic_set=None, overrides=None):
    options = subset.Options()
    options.layout_features = features
    options.name_IDs = ['*']
    options.notdef_outline = True
    font = TTFont(source)
    if stylistic_set or overrides:
        remap_glyphs(font, unicodes, stylistic_set, overrides or {})
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=unicodes)
    subsetter.subset(font)
    # both licenses ask derived fonts to carry a new name
    name = font['name']
    for record_id, value in [(1, family), (3, f'{family} subset'), (4, family), (6, postscript), (16, family), (10, description)]:
        name.setName(value, record_id, 3, 1, 0x409)
    cff = font['CFF '].cff
    cff.fontNames = [postscript]
    cff.topDictIndex[0].FullName = family
    cff.topDictIndex[0].FamilyName = family
    font.flavor = 'woff2'
    font.save(os.path.join(fonts, out))
    print(f'wrote {out} with {len(font.getGlyphOrder())} glyphs ({os.path.getsize(os.path.join(fonts, out)) // 1024} KB)')


os.makedirs(fonts, exist_ok=True)
build(sys.argv[1], core, 'Textbook Math', 'TextbookMath',
      'Subset of Latin Modern Math by B. Jackowski, P. Strzelczyk and P. Pianowski', 'textbook-math.woff2', ['*'])
build(sys.argv[2], SCRIPT, 'Textbook Math Script', 'TextbookMathScript',
      'Subset of STIX Two Math by The STIX Fonts Project Authors', 'textbook-math-script.woff2', [], 'ss01',
      # the medium diamond matches the size of the latin modern square used for the box operator
      {0x25C7: 'uni2B26'})
