"""Shared YDQ format and realm card lookup."""
import json
import re
import subprocess
from pathlib import Path

catalog = json.loads(subprocess.check_output(['node', '-e', """
global.window=global;
for(const file of ['cards','anime','manga','video-games','toei','game-prints'])require('./data/duel-'+file);
console.log(JSON.stringify(YUGIOH_CARDS.cards.map(c=>c?.[0])));
"""]))


def parse_puzzle(file, data, lookup):
    text = data.decode('cp932')
    fields = dict(re.findall(r'^(\w+)=(\w+)', text, re.M))
    assert fields.pop('Phase') == 'MAIN1'

    def card(key):
        cid = int(fields.pop(key))
        return lookup(cid)

    players = []
    for p in '01':
        side = dict(lp=int(fields.pop('PlayerLP'+p)), zones=[])
        for i in range(11):
            key = f'CardInGame{p}_{i:03}'
            if key in fields:
                side['zones'].append([i, card(key), int(fields.pop(key+'_Face')),
                                      int(fields.pop(key+'_Turn')) if i < 5 else 0])
        for src, dest in zip(['Hand','Deck','Fusion','Grave','Exclude'],
                             ['hand','deck','fusion','grave','banished']):
            key = 'CardIn'+src+p
            side[dest] = [card(f'{key}_{i:03}') for i in range(int(fields.pop(key)))]
        players.append(side)
    equips = []
    continuous = None
    index = 0
    while f'EquipAct{index:03}_Type' in fields:
        key = f'EquipAct{index:03}_'
        index += 1
        kind = fields.pop(key+'Type')
        link = [int(fields.pop(key+k)) for k in ('SrcPlayer','SrcLocate','DstPlayer','DstLocate')]
        if kind == 'DURINGFACE':
            assert continuous is None
            continuous = link
        else:
            assert kind == 'EQUIPMENT'
            equips.append(link)
    assert not fields, (file, fields)
    row = dict(id=Path(file).stem, players=players, equips=equips)
    if continuous:
        row['continuous'] = continuous
    return row
