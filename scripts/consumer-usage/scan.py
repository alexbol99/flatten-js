#!/usr/bin/env python3
"""Map which @flatten-js/core symbols consumer repos use (P1.6).

Usage: python3 -I scan.py <dir-of-shallow-clones> <flatten-js-src-dir>
Each subdirectory of <dir-of-shallow-clones> is one repo (owner__name).
Prints JSON: per repo the import styles, imported names, members reached
through a default/namespace import, and flatten-js method/getter names
called in files that import the library. Method counts are heuristic: a
name that flatten-js defines may belong to another object at the call site.
"""
import collections, json, os, re, sys

EXT = ('.ts', '.tsx', '.js', '.mjs', '.cjs', '.mts')
SKIP = {'node_modules', 'dist', '.git', 'build', 'out', '.next'}
PKG = '@flatten-js/core'
IMPORT = re.compile(r'''import\s+(type\s+)?((?:(?!\bfrom\b|\bimport\b)[^;])*?)\s+from\s+['"]@flatten-js/core['"]''', re.S)
DESTRUCT = re.compile(r'''(?:const|let|var)\s+\{([^}]*)\}\s*=\s*(?:await\s+import|require)\(\s*['"]@flatten-js/core['"]''', re.S)
BIND = re.compile(r'''(?:const|let|var)\s+(\w+)\s*=\s*(?:await\s+import|require)\(\s*['"]@flatten-js/core['"]''')
NAMESPACES = {'BooleanOperations', 'Relations', 'Utils', 'Distance', 'Errors'}
GENERIC = set('map filter forEach push reduce slice join some every find sort concat includes toString keys values '
              'entries has get set add delete next from min max abs sqrt splice pop shift indexOf test replace split '
              'trim then catch apply call bind toFixed flat flatMap fill reverse clear assign search insert remove'.split())


def strip_comments(s):
    s = re.sub(r'/\*.*?\*/', '', s, flags=re.S)
    return re.sub(r'(?m)(^|\s)//.*$', r'\1', s)


def library_names(src):
    methods, getters = set(), set()
    for dp, _, fns in os.walk(src):
        for fn in fns:
            if fn.endswith('.js'):
                s = open(os.path.join(dp, fn), errors='ignore').read()
                for m in re.finditer(r'(?m)^    (?:static )?(get |set )?([a-zA-Z_]\w*)\s*\(', s):
                    (getters if m.group(1) == 'get ' else methods).add(m.group(2))
    methods -= {'constructor', 'if', 'for', 'while', 'switch', 'return', 'catch'}
    return methods - GENERIC, getters - GENERIC


def scan(root, src):
    methods, getters = library_names(src)
    out = {}
    for repo in sorted(os.listdir(root)):
        rp = os.path.join(root, repo)
        if not os.path.isdir(rp):
            continue
        r = {k: collections.Counter() for k in ('styles', 'named', 'members', 'methods', 'getters')}
        files = []
        for dp, dns, fns in os.walk(rp):
            dns[:] = [d for d in dns if d not in SKIP]
            for fn in fns:
                if not fn.endswith(EXT):
                    continue
                p = os.path.join(dp, fn)
                s = open(p, errors='ignore').read()
                if PKG not in s:
                    continue
                s = strip_comments(s)
                if PKG not in s:
                    continue
                files.append(os.path.relpath(p, rp))
                bound = []
                for m in IMPORT.finditer(s):
                    t = ' (type)' if m.group(1) else ''
                    clause = m.group(2).strip()
                    d = re.match(r'^(\w+)\s*(,|$)', clause)
                    if d:
                        r['styles']['default' + t] += 1; bound.append(d.group(1))
                    ns = re.search(r'\*\s+as\s+(\w+)', clause)
                    if ns:
                        r['styles']['namespace' + t] += 1; bound.append(ns.group(1))
                    b = re.search(r'\{([^}]*)\}', clause)
                    if b:
                        r['styles']['named' + t] += 1
                        for n in filter(None, (x.strip() for x in b.group(1).split(','))):
                            typed = bool(t) or n.startswith('type ')
                            n = n.replace('type ', '').split(' as ')[0].strip()
                            r['named'][n + (' [type]' if typed else '')] += 1
                for m in DESTRUCT.finditer(s):
                    r['styles']['dynamic import / require, destructured'] += 1
                    for n in filter(None, (x.strip().split(':')[0].strip() for x in m.group(1).split(','))):
                        r['named'][n] += 1
                for m in BIND.finditer(s):
                    r['styles']['require / dynamic import, bound'] += 1; bound.append(m.group(1))
                if 'typeof import("@flatten-js/core")' in s:
                    r['styles']['typeof import()'] += 1
                for ns in set(bound):
                    for m in re.finditer(r'\b' + re.escape(ns) + r'\.(\w+)(?:\.(\w+))?', s):
                        a, b = m.groups()
                        r['members'][f'{a}.{b}' if a in NAMESPACES and b else a] += 1
                for m in re.finditer(r'\.(\w+)\s*\(', s):
                    if m.group(1) in methods:
                        r['methods'][m.group(1)] += 1
                for m in re.finditer(r'\.(\w+)\b(?!\s*\()', s):
                    if m.group(1) in getters:
                        r['getters'][m.group(1)] += 1
        if files:
            out[repo] = {'files': len(files), **{k: dict(v.most_common()) for k, v in r.items()}}
    return out


if __name__ == '__main__':
    json.dump(scan(sys.argv[1], sys.argv[2]), sys.stdout, indent=1)
