"""Who the faces belong to. The order is the order of the tiles in faces.webp.

The first sixteen keep the place the old likenesses had, so that Min-jae, his
family, Lee and the scout stay who they are in every chapter.
"""
# The base is one body for everybody, and at rest it looks angry: the inner ends
# of the brows are low and the corners of the mouth hang. Everybody gets some of
# that back. A woman's brow lies further back than the average, her jaw is
# narrower and her lips are fuller.
CALM, CORNERS = 'expression/units/asian/eyebrows-left-inner-up', 'mouth/mouth-angles-up'
FOLD = {CALM: .07, CORNERS: .3, 'eyes/l-eye-corner2-up': .12, 'eyes/l-eye-epicanthus-in': .55, 'eyes/l-eye-eyefold-angle-down': .3}
SOFT = {CALM: .14, CORNERS: .5, 'eyes/l-eye-epicanthus-in': .5, 'eyes/l-eye-eyefold-angle-down': .05, 'eyes/l-eye-scale-incr': .16,
        'eyes/l-eye-corner2-up': .12, 'eyebrows/eyebrows-trans-backward': .6, 'chin/chin-width-decr': .4, 'chin/chin-jaw-drop-decr': .4,
        'nose/nose-scale-depth-decr': .25, 'nose/nose-width2-decr': .25, 'mouth/mouth-upperlip-volume-incr': .28,
        'mouth/mouth-lowerlip-volume-incr': .15, 'mouth/mouth-cupidsbow-incr': .2, 'mouth/mouth-scale-horiz-decr': .15}
# A child is mostly forehead, cheeks and eyes. The nose and chin come later.
CHILD = {CALM: .2, CORNERS: .55, 'eyes/l-eye-epicanthus-in': .6, 'eyes/l-eye-eyefold-angle-down': .05, 'eyes/l-eye-scale-incr': .3,
         'eyebrows/eyebrows-trans-backward': .6, 'chin/chin-width-decr': .3, 'chin/chin-height-decr': .35,
         'chin/chin-prominent-decr': .25, 'nose/nose-scale-vert-decr': .3, 'nose/nose-scale-depth-decr': .45,
         'mouth/mouth-scale-horiz-decr': .25, 'mouth/mouth-upperlip-volume-incr': .25, 'cheek/l-cheek-volume-incr': .35}

# Drawn hair by hair: how deep the brow is in millimetres, how far its middle
# rises over its ends, how much lower the tail is than the head, how dense.
BROWS = dict(plain=(8., 1.6, 1., 1.15), heavy=(9.4, 1.2, .6, 1.25), flat=(8.2, .5, .4, 1.15), arched=(7.6, 2.8, 2., 1.1),
             woman=(6.4, 1.8, .7, .95), soft=(6., 2.2, .3, .9), thin=(6., 2., 1.3, 1.), child=(5.4, 1.8, .2, .8), old=(7.4, 1.4, 2.6, .9))


def person(name, sex, age, brow='plain', tone=(1, 1, 1), hairline=.72, marks=0., lips=1., line=1., **kw):
    """tone multiplies the skin, marks adds sun spots, line deepens the wrinkles.
    years: how old a child is."""
    young = kw.pop('years', None)
    shape = dict(CHILD if young else SOFT if sex == 'female' else FOLD)
    for key, amount in kw.pop('shape', {}).items():
        shape[key] = shape.get(key, 0)+amount if key in shape else amount
    if young:  # the youngest base is eleven
        shape['head/head-age-decr'] = (11-young)*.14
    skin = 'young' if age < 30 else 'middleage' if age < 54 else 'old'
    return dict(name=name, skin=f'{skin}_asian_{sex}', age=age, male=kw.pop('male', .97 if sex == 'male' else .05),
                shape=shape, calm=1. if sex == 'female' or young else .6, kid=bool(young), brow=BROWS[brow], tone=tone, hairline=hairline, marks=marks, lips=lips, line=line, **kw)


BONES, HOLLOW, FULL = 'cheek/l-cheek-bones-incr', 'cheek/l-cheek-volume-decr', 'cheek/l-cheek-volume-incr'
SUN, WAN, RUDDY = (.92, .9, .87), (1.02, 1.03, 1.04), (1.01, .98, .95)

PERSONS = [
    # A narrow jaw and tired lids: she has been up since four.
    person('mother', 'female', 38, 'woman', SUN, .73, .3, weight=.42, shape={
        BONES: .4, 'head/head-oval': .35, 'eyes/l-eye-bag-incr': .3, '<eyes/l-eye-corner2-down': .2,
        'mouth/mouth-angles-down': .15, '<nose/nose-trans-in': .1}),
    person('sister', 'female', 11, 'child', WAN, .7, male=0, years=9, weight=.5, shape={
        'nose/nose-point-up': .2, '<mouth/mouth-angles-up': .2, 'ears/l-ear-wing-incr': .25}),
    person('father', 'male', 49, 'plain', SUN, .8, .6, weight=.3, muscle=.6, shape={
        HOLLOW: .5, 'head/head-rectangular': .4, BONES: .55, 'nose/nose-hump-incr': .25, '<nose/nose-trans-in': .25,
        'mouth/mouth-laugh-lines-in': .4}),
    person('friend', 'male', 23, 'flat', WAN, .7, weight=.4, male=.95, shape={
        'head/head-oval': .35, 'nose/nose-hump-incr': .15, '<eyes/l-eye-height2-decr': .15, 'chin/chin-prominent-incr': .1}),
    person('lee', 'male', 42, 'heavy', (1, .97, .94), .72, .35, weight=.38, muscle=.7, shape={
        'head/head-square': .45, 'chin/chin-width-incr': .3, 'eyebrows/eyebrows-trans-down': .3,
        '>nose/nose-trans-in': .3, 'chin/chin-cleft-incr': .3}),
    person('mentor', 'male', 66, 'old', SUN, .86, .9, weight=.27, shape={
        HOLLOW: .6, 'head/head-rectangular': .3, BONES: .4, 'eyes/l-eye-bag-incr': .5, 'nose/nose-point-down': .3}),
    person('young woman', 'female', 24, 'soft', (1.02, 1, .98), .72, weight=.4, shape={
        'head/head-oval': .5, '<eyes/l-eye-height2-incr': .12}),
    person('older woman', 'female', 52, 'thin', SUN, .8, .6, line=.8, weight=.6, shape={
        'head/head-round': .45, 'mouth/mouth-angles-down': .2, '<eyes/l-eye-corner2-down': .25}),
    person('boy', 'male', 11, 'child', SUN, .7, male=.6, years=9, weight=.42, shape={
        'head/head-round': .2, 'ears/l-ear-wing-incr': .5, 'nose/nose-point-up': .2}),
    person('gaunt soldier', 'male', 36, 'heavy', SUN, .76, .4, weight=.24, muscle=.6, shape={
        HOLLOW: .5, BONES: .55, 'head/head-invertedtriangular': .35, '<nose/nose-trans-in': .3, 'nose/nose-hump-incr': .3}),
    person('clerk', 'male', 21, 'flat', WAN, .69, weight=.36, muscle=.45, shape={
        'head/head-invertedtriangular': .25, 'chin/chin-prominent-decr': .2, 'eyes/l-eye-scale-incr': .15,
        '>mouth/mouth-angles-up': .2}),
    person('stout man', 'male', 40, 'plain', RUDDY, .8, .5, weight=.72, muscle=.55, shape={
        'head/head-round': .4, 'nose/nose-scale-horiz-incr': .35, 'mouth/mouth-lowerlip-volume-incr': .3}),
    person('conscript', 'male', 20, 'flat', RUDDY, .69, .1, weight=.55, shape={
        FULL: .35, 'head/head-round': .3, 'nose/nose-base-up': .2, 'ears/l-ear-wing-incr': .35, 'mouth/mouth-upperlip-volume-incr': .25}),
    person('sergeant', 'male', 34, 'heavy', SUN, .74, .5, weight=.5, muscle=.8, shape={
        'head/head-square': .55, 'chin/chin-jaw-drop-incr': .2, '>nose/nose-trans-in': .45, 'nose/nose-width2-incr': .4,
        'eyebrows/eyebrows-angle-down': .4}),
    person('farm lad', 'male', 26, 'plain', (.88, .855, .82), .7, .3, weight=.42, muscle=.65, shape={
        'chin/chin-prominent-incr': .3, 'head/head-diamond': .35, BONES: .4, 'mouth/mouth-scale-horiz-incr': .25}),
    person('weathered man', 'male', 47, 'arched', (.85, .815, .77), .79, 1, weight=.32, muscle=.65, shape={
        BONES: .6, HOLLOW: .3, 'head/head-triangular': .3, 'mouth/mouth-laugh-lines-in': .5, 'nose/nose-flaring-incr': .3,
        '<eyes/l-eye-height2-decr': .3}),
    person('teacher', 'male', 55, 'plain', WAN, .86, .4, weight=.36, shape={
        'head/head-oval': .4, 'nose/nose-scale-vert-incr': .3, 'mouth/mouth-scale-horiz-decr': .2, 'eyes/l-eye-bag-incr': .4}),
    person('grandfather', 'male', 74, 'old', SUN, .92, 1, weight=.22, shape={
        HOLLOW: .7, BONES: .5, 'nose/nose-point-down': .5, 'mouth/mouth-lowerlip-volume-decr': .4, 'ears/l-ear-scale-incr': .4,
        '<mouth/mouth-angles-down': .3}),
    person('grandmother', 'female', 72, 'old', (.95, .9, .85), .82, 1, line=1.2, weight=.36, shape={
        'head/head-diamond': .4, HOLLOW: .5, 'mouth/mouth-upperlip-volume-decr': .4, 'mouth/mouth-lowerlip-volume-decr': .3,
        'eyes/l-eye-corner2-down': .3, 'chin/chin-prominent-incr': .3}),
    person('broad woman', 'female', 33, 'woman', RUDDY, .74, .4, weight=.66, shape={
        'head/head-round': .3, BONES: .5, 'nose/nose-scale-horiz-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .2}),
    person('thin woman', 'female', 45, 'thin', SUN, .75, .6, weight=.26, shape={
        HOLLOW: .4, 'head/head-rectangular': .3, 'nose/nose-hump-incr': .2, '<nose/nose-trans-in': .2,
        'mouth/mouth-scale-horiz-incr': .2, 'eyes/l-eye-bag-incr': .4}),
    person('small girl', 'female', 11, 'child', RUDDY, .7, male=0, years=6, weight=.6, shape={
        'head/head-round': .45, 'eyes/l-eye-trans-out': .2}),
    person('small boy', 'male', 11, 'child', SUN, .69, male=.5, years=7, weight=.4, shape={
        'head/head-oval': .3, '>ears/l-ear-wing-incr': .4}),
    person('officer', 'male', 50, 'arched', (1, .96, .93), .82, .3, weight=.5, muscle=.6, shape={
        'head/head-rectangular': .5, 'nose/nose-greek-incr': .25, 'mouth/mouth-angles-down': .35, 'chin/chin-width-incr': .3}),
]
