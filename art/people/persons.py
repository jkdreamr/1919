"""Who the faces belong to. The order is the order of the tiles in faces.webp.

The first sixteen keep the place the old likenesses had, so that Min-jae, his
family, Lee and the scout stay who they are in every chapter.
"""
FOLD = {'eyes/l-eye-epicanthus-in': .55, 'eyes/l-eye-eyefold-angle-down': .35}


def person(name, sex, age, brow=1, tone=(1, 1, 1), hairline=.72, marks=0., lips=1., line=1., **kw):
    """tone multiplies the skin, marks adds sun spots, line deepens the wrinkles."""
    shape = dict(FOLD)
    shape.update(kw.pop('shape', {}))
    skin = 'young' if age < 30 else 'middleage' if age < 54 else 'old'
    return dict(name=name, skin=f'{skin}_asian_{sex}', age=age, male=kw.pop('male', .97 if sex == 'male' else .05),
                shape=shape, brow=brow, tone=tone, hairline=hairline, marks=marks, lips=lips, line=line, **kw)


BONES, HOLLOW, FULL = 'cheek/l-cheek-bones-incr', 'cheek/l-cheek-volume-decr', 'cheek/l-cheek-volume-incr'
SUN, WAN, RUDDY = (.93, .9, .86), (1.02, 1.03, 1.04), (1.03, .97, .95)

PERSONS = [
    # A narrow jaw and tired lids: she has been up since four.
    person('mother', 'female', 38, 2, SUN, .73, .3, weight=.42, shape={
        BONES: .4, 'head/head-oval': .35, 'eyes/l-eye-bag-incr': .3, '<eyes/l-eye-corner2-down': .2,
        'mouth/mouth-angles-down': .15, '<nose/nose-trans-in': .1}),
    person('sister', 'female', 11, 6, WAN, .7, male=.1, weight=.5, shape={
        FULL: .3, 'nose/nose-point-up': .2, '<mouth/mouth-angles-up': .2, 'ears/l-ear-wing-incr': .25}),
    person('father', 'male', 49, 9, SUN, .8, .6, weight=.3, muscle=.6, shape={
        HOLLOW: .5, 'head/head-rectangular': .4, BONES: .55, 'nose/nose-hump-incr': .25, '<nose/nose-trans-in': .25,
        'mouth/mouth-laugh-lines-in': .4}),
    person('friend', 'male', 23, 8, WAN, .7, weight=.4, male=.95, shape={
        'head/head-oval': .35, 'nose/nose-hump-incr': .15, '<eyes/l-eye-height2-decr': .15, 'chin/chin-prominent-incr': .1}),
    person('lee', 'male', 42, 9, (1, .97, .94), .72, .35, weight=.38, muscle=.7, shape={
        'head/head-square': .45, 'chin/chin-width-incr': .3, 'eyebrows/eyebrows-trans-down': .3,
        '>nose/nose-trans-in': .3, 'chin/chin-cleft-incr': .3}),
    person('mentor', 'male', 66, 12, SUN, .86, .9, weight=.27, shape={
        HOLLOW: .6, 'head/head-rectangular': .3, BONES: .4, 'eyes/l-eye-bag-incr': .5, 'nose/nose-point-down': .3}),
    person('young woman', 'female', 24, 4, (1.02, 1, .98), .72, weight=.4, shape={
        'head/head-oval': .5, 'chin/chin-width-decr': .2, '<eyes/l-eye-height2-incr': .12}),
    person('older woman', 'female', 58, 5, SUN, .84, .8, weight=.6, shape={
        'head/head-round': .45, 'mouth/mouth-angles-down': .2, '<eyes/l-eye-corner2-down': .25}),
    person('boy', 'male', 11, 1, SUN, .7, male=.9, weight=.42, shape={
        'head/head-round': .2, 'ears/l-ear-wing-incr': .5, 'nose/nose-point-up': .2}),
    person('gaunt soldier', 'male', 36, 12, SUN, .76, .4, weight=.24, muscle=.6, shape={
        HOLLOW: .5, BONES: .55, 'head/head-invertedtriangular': .35, '<nose/nose-trans-in': .3, 'nose/nose-hump-incr': .3}),
    person('clerk', 'male', 21, 7, WAN, .69, weight=.36, muscle=.45, shape={
        'head/head-invertedtriangular': .25, 'chin/chin-prominent-decr': .2, 'eyes/l-eye-scale-incr': .15,
        '>mouth/mouth-angles-up': .2}),
    person('stout man', 'male', 40, 9, RUDDY, .8, .5, weight=.72, muscle=.55, shape={
        'head/head-round': .4, 'nose/nose-scale-horiz-incr': .35, 'mouth/mouth-lowerlip-volume-incr': .3}),
    person('conscript', 'male', 20, 9, RUDDY, .69, .1, weight=.55, shape={
        FULL: .35, 'head/head-round': .3, 'nose/nose-base-up': .2, 'ears/l-ear-wing-incr': .35, 'mouth/mouth-upperlip-volume-incr': .25}),
    person('sergeant', 'male', 34, 12, SUN, .74, .5, weight=.5, muscle=.8, shape={
        'head/head-square': .55, 'chin/chin-jaw-drop-incr': .2, '>nose/nose-trans-in': .45, 'nose/nose-width2-incr': .4,
        'eyebrows/eyebrows-angle-down': .4}),
    person('farm lad', 'male', 26, 9, (.9, .86, .81), .7, .3, weight=.42, muscle=.65, shape={
        'chin/chin-prominent-incr': .3, 'head/head-diamond': .35, BONES: .4, 'mouth/mouth-scale-horiz-incr': .25}),
    person('weathered man', 'male', 47, 9, (.88, .82, .76), .79, 1, weight=.32, muscle=.65, shape={
        BONES: .6, HOLLOW: .3, 'head/head-triangular': .3, 'mouth/mouth-laugh-lines-in': .5, 'nose/nose-flaring-incr': .3,
        '<eyes/l-eye-height2-decr': .3}),
    person('teacher', 'male', 55, 8, WAN, .86, .4, weight=.36, shape={
        'head/head-oval': .4, 'nose/nose-scale-vert-incr': .3, 'mouth/mouth-scale-horiz-decr': .2, 'eyes/l-eye-bag-incr': .4}),
    person('grandfather', 'male', 74, 9, SUN, .92, 1, weight=.22, shape={
        HOLLOW: .7, BONES: .5, 'nose/nose-point-down': .5, 'mouth/mouth-lowerlip-volume-decr': .4, 'ears/l-ear-scale-incr': .4,
        '<mouth/mouth-angles-down': .3}),
    person('grandmother', 'female', 72, 5, (.95, .9, .85), .82, 1, weight=.36, shape={
        'head/head-diamond': .4, HOLLOW: .5, 'mouth/mouth-upperlip-volume-decr': .4, 'mouth/mouth-lowerlip-volume-decr': .3,
        'eyes/l-eye-corner2-down': .4, 'chin/chin-prominent-incr': .3}),
    person('broad woman', 'female', 33, 1, RUDDY, .74, .4, weight=.62, muscle=.6, shape={
        'head/head-square': .3, BONES: .5, 'nose/nose-scale-horiz-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .2}),
    person('thin woman', 'female', 45, 2, SUN, .75, .6, weight=.26, shape={
        HOLLOW: .4, 'head/head-rectangular': .3, 'nose/nose-hump-incr': .2, '<nose/nose-trans-in': .2,
        'mouth/mouth-scale-horiz-incr': .2, 'eyes/l-eye-bag-incr': .4}),
    person('small girl', 'female', 11, 6, RUDDY, .7, male=.2, weight=.6, shape={
        'head/head-round': .45, FULL: .4, 'eyes/l-eye-trans-out': .2}),
    person('small boy', 'male', 11, 7, SUN, .69, male=.8, weight=.3, shape={
        'head/head-oval': .3, 'chin/chin-width-decr': .3, 'eyes/l-eye-scale-incr': .2, '>ears/l-ear-wing-incr': .4}),
    person('officer', 'male', 50, 4, (1, .96, .93), .82, .3, weight=.5, muscle=.6, shape={
        'head/head-rectangular': .5, 'nose/nose-greek-incr': .25, 'mouth/mouth-angles-down': .35, 'chin/chin-width-incr': .3}),
]
