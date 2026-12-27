# Held weapons and hands: static art sources

Covers the still parts of `src/heldWeapons.js`, the hand surfaces in
`src/handMesh.js` and two texture tiles. Moving parts, rigging, sights,
sockets and animation are not described here.

## Shipped third-party material

| File | Source | Author | License |
| --- | --- | --- | --- |
| `public/surfaces/stock_walnut.webp` | [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) | Jenelle van Heerden, Poly Haven | [CC0](https://polyhaven.com/license) |
| `public/surfaces/gun_steel.webp` | [Metal004](https://ambientcg.com/view?id=Metal004) | ambientCG | [CC0 1.0](https://docs.ambientcg.com/license/) |

Both are 1024 px data tiles, not colour photographs:

- Walnut: R is tone with broad colour drift removed, G is open pores,
  B is roughness. The grain is turned to run along V.
- Steel: R is tone, G is hairline roughness, B is height with nicks.

The game supplies the colour. No third-party model or code is included.

## Historical basis

**Rifle.** A long Japanese bolt-action service rifle, marked as a Type 38.

- The Smithsonian holds the preceding
  [Type 30](https://n2t.net/ark:/65665/ng49ca746a2-11a7-704b-e053-15f76fa0b4fa)
  (object AF.30000), used for overall proportion.
- Japan sent over 200,000 Type 38 rifles and carbines to China in 1917-1918
  ([Type 38 rifle](https://en.wikipedia.org/wiki/Type_38_rifle), citing Ness and
  Shih). Independence fighters also obtained Czechoslovak Legion arms
  (Zdenka Klöslová,
  [Czech Arms for Korean Independence Fighters](https://kramerius.lib.cas.cz/view/uuid:70232fa5-cc52-4b06-912c-03c4b73c530f?page=uuid:25d33010-9fdb-4130-bac1-84903c931e35),
  Archiv Orientální 71, 2003; cited by title, not read in full). From this we
  infer that a Type 38 is plausible in Manchuria in 1919-1920, as one weapon in
  a mixed supply.
- The receiver follows a photographed Type 38: chrysanthemum nearest the
  muzzle, two gas vents, then 三八式.
- The chrysanthemum in that photograph has been ground off. We found no
  evidence for doing this to a rifle in 1919, so the game's crest is whole.

**Pistol.** An unmarked early self-loader, influenced by the FN Browning
M1900. An Jung-geun used an M1900 at Harbin in 1909
([FN M1900](https://en.wikipedia.org/wiki/FN_M1900)).

### Known departures

These need changes to moving parts, sights or hand placement, so they remain:

- The rifle has three narrow bands and no sliding dust cover. It is a
  composite and should not be captioned as an exact Type 38.
- The pistol has a large open rear sight and a rear spur. It is not an exact
  M1900, and carries no maker's mark for that reason.

## Reference images, not shipped or traced

- [Type 38 receiver inscriptions](https://commons.wikimedia.org/wiki/File:Arisaka_Type_38_rifle_action_inscriptions.JPG),
  Ca.garcia.s, CC BY-SA 3.0.
- [Browning 1900, Russia](https://commons.wikimedia.org/wiki/File:Browning1900russia.JPG),
  public domain.
- [Browning 1900](https://commons.wikimedia.org/wiki/File:Browning_1900_(6971783631).jpg),
  CC BY 2.0.

The receiver marks are drawn from short strokes in code.

## Hands

No new asset. The sculpt's own relief places soil in creases and around the
nails and dry, flushed skin over high points. Nails are cut back by about
2 mm, with an uneven free edge. Skin vertices do not move.
