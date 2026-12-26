"""One entry per portrait tile, in atlas order."""
FOLD = {'eyes/l-eye-epicanthus-in': .55, 'eyes/l-eye-eyefold-down': .35}


def person(skin, age, male, **kw):
    shape = dict(FOLD)
    shape.update(kw.pop('shape', {}))
    return dict(skin=skin, age=age, male=male, shape=shape, **kw)


SPECS = [
    # mother, sister, father, Min-jae
    person('middleage_asian_female', 38, .06, weight=.42, shape={'cheek/l-cheek-bones-incr': .35, 'head/head-oval': .3}),
    person('young_asian_female', 11, .1, weight=.5, shape={'cheek/l-cheek-volume-incr': .25}),
    person('middleage_asian_male', 49, 1, weight=.3, muscle=.6, shape={'cheek/l-cheek-volume-decr': .5, 'head/head-rectangular': .35, 'cheek/l-cheek-bones-incr': .5}),
    person('young_asian_male', 23, .95, weight=.4, shape={'head/head-oval': .35, 'nose/nose-hump-incr': .15}),
    # Lee, mentor, young woman, older woman
    person('middleage_asian_male', 42, 1, weight=.38, muscle=.7, shape={'head/head-square': .4, 'chin/chin-width-incr': .3}),
    person('old_asian_male', 66, 1, weight=.27, shape={'cheek/l-cheek-volume-decr': .6, 'head/head-rectangular': .3}),
    person('young_asian_female', 24, .05, weight=.4, shape={'head/head-oval': .5, 'chin/chin-width-decr': .2}),
    person('old_asian_female', 58, .1, weight=.6, shape={'head/head-round': .4}),
    # boy, soldier, soldier, soldier
    person('young_asian_male', 11, .9, weight=.45, shape={'head/head-round': .2}),
    person('middleage_asian_male', 36, 1, weight=.24, muscle=.6, shape={'cheek/l-cheek-volume-decr': .5, 'cheek/l-cheek-bones-incr': .5, 'head/head-invertedtriangular': .3}),
    person('young_asian_male', 25, 1, weight=.42, muscle=.65, shape={'chin/chin-prominent-incr': .25, 'head/head-square': .25}),
    person('middleage_asian_male', 40, 1, weight=.62, muscle=.55, shape={'head/head-round': .3, 'nose/nose-scale-horiz-incr': .3}),
]
