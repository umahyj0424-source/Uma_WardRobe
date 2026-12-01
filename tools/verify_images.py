"""Check the site's image paths and SHA-256 values in a directory or ZIP."""
import argparse
import hashlib
import json
import re
import sys
import zipfile
from collections import defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'
IMAGE = re.compile(r'images/(\d+)/(race|casual)/([a-f0-9]{64})\.(?:png|jpe?g|webp)', re.I)


def targets(catalog):
    people = {str(p['character_id']) for p in catalog['characters'] if p['playability'] == 'playable'}
    required = {}
    for card in catalog['game_cards']:
        cid, dress = str(card['character_id']), str(card['game_dress_id'])
        if cid in people:
            required[('race', cid, dress)] = 'card:' + str(card['card_id'])
    for cid in sorted(people):
        required[('casual', cid, '')] = 'casual:' + cid
    assets = defaultdict(list)
    for a in catalog['image_assets']:
        cid, kind = str(a['character_id']), a['asset_type']
        path = a.get('local_path') or ''
        match = IMAGE.fullmatch(path)
        if a['status'] != 'downloaded' or not match or match.groups() != (cid, kind, a.get('local_sha256')):
            continue
        if kind == 'casual' and cid + '-casual' not in str(a['target_indices']).split('|'):
            continue
        key = (kind, cid, str(a['game_dress_id']) if kind == 'race' else '')
        assets[key].append((a['variant'] != 'stand', path))
    return {name: [path for _, path in sorted(set(assets[key]))] for key, name in required.items()}


def verify(source, detail):
    catalog = json.loads((DATA / 'catalog.json').read_text(encoding='utf-8-sig'))
    groups = targets(catalog)
    archive = None
    if source.is_file():
        archive = zipfile.ZipFile(source)
        entries = defaultdict(list)
        for member in archive.infolist():
            parts = member.filename.replace(chr(92), '/').split('/')
            suffix = 'images/' + '/'.join(parts[-3:])
            if not member.is_dir() and IMAGE.fullmatch(suffix):
                entries[suffix].append(member)
    elif not source.is_dir():
        raise ValueError('폴더 또는 ZIP 경로를 찾을 수 없습니다.')
    counts = defaultdict(int)

    def check(path):
        if archive:
            found = entries[path]
            if len(found) > 1:
                return '중복 경로'
            if not found:
                return '누락'
            stream = archive.open(found[0])
        else:
            f = source.joinpath(*path.split('/')[1:])
            if not f.is_file():
                return '누락'
            stream = f.open('rb')
        with stream:
            digest = hashlib.sha256()
            for block in iter(lambda: stream.read(1024 * 1024), b''):
                digest.update(block)
        return '정상' if digest.hexdigest() == Path(path).stem else '해시 불일치'

    try:
        for name, paths in groups.items():
            if not paths:
                counts['대표 메타데이터 누락'] += 1
                if detail:
                    print(name, '경로 미등록')
                continue
            for i, path in enumerate(paths):
                role = '대표' if i == 0 else '대체'
                result = check(path)
                counts[role + ' ' + result] += 1
                if detail and result != '정상':
                    print(name, role, result, path)
    finally:
        if archive:
            archive.close()
    print('검사한 의상', len(groups), '종')
    for k, v in sorted(counts.items()):
        print(k, v)
    return 0 if counts['대표 정상'] == len(groups) and not any(
        '해시 불일치' in k or '중복 경로' in k for k in counts) else 1


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='의상 이미지 경로 및 SHA-256 검증 (읽기 전용)')
    parser.add_argument('source', nargs='?', type=Path, default=DATA / 'images', help='images 폴더 또는 이미지 ZIP')
    parser.add_argument('--detail', action='store_true', help='누락·불일치 경로를 한 줄씩 출력')
    args = parser.parse_args()
    try:
        sys.exit(verify(args.source, args.detail))
    except (OSError, ValueError, zipfile.BadZipFile, KeyError) as err:
        parser.exit(2, str(err) + '\n')
