import type { Kit } from '../../city/layers/old-kit';
import type { CityContext } from '../../city/types';
import * as C from './landmarks-early-churches';
import * as L from './landmarks-early-palaces';
import type { Ctx } from './landmarks-early-site';
import * as W from './landmarks-early-walls';

/** What the stone layer bakes (see landmarks-early.ts), each builder on its own so one failing leaves the rest. */
const MAIN: [string, (x: Ctx) => void][] = [
  ['lutetia', W.lutetia],
  ['walls', W.walls],
  ['bastille', W.bastille],
  ['chatelet', W.chatelet],
  ['temple', W.temple],
  ['vincennes', W.vincennes],
  ['arches', W.arches],
  ['bridges', W.bridges],
  ['windmills', W.windmills],
  ['notre-dame', C.notreDame],
  ['sainte-chapelle', C.sainteChapelle],
  ['saint-denis', C.saintDenis],
  ['saint-germain-des-pres', C.saintGermainDesPres],
  ['sainte-genevieve', C.sainteGenevieve],
  ['saint-etienne-du-mont', C.saintEtienneDuMont],
  ['saint-germain-l-auxerrois', C.saintGermainAuxerrois],
  ['saint-gervais', C.saintGervais],
  ['saint-eustache', C.saintEustache],
  ['saint-sulpice', C.saintSulpice],
  ['tour-saint-jacques', C.tourSaintJacques],
  ['sorbonne', C.sorbonne],
  ['val-de-grace', C.valDeGrace],
  ['pantheon', C.pantheon],
  ['invalides-dome', C.invalidesDome],
  ['madeleine', C.madeleine],
  ['saint-augustin', C.saintAugustin],
  ['sacre-coeur', C.sacreCoeur],
  ['louvre', L.louvre],
  ['palais-cite', L.palaisCite],
  ['palais-royal', L.palaisRoyal],
  ['luxembourg', L.luxembourg],
  ['invalides', L.invalides],
  ['institut', L.institut],
  ['palais-bourbon', L.palaisBourbon],
  ['ecole-militaire', L.ecoleMilitaire],
  ['place-des-vosges', L.placeDesVosges],
  ['vendome', L.vendome],
  ['concorde', L.concorde],
  ['versailles', L.versailles],
  ['opera', L.opera],
  ['trocadero', L.trocadero],
  ['halles', L.halles],
  ['stations', L.stations],
  ['galerie-des-machines', L.galerieDesMachines],
];

/** The buildings the Commune burned in May 1871: their own layer, for its burn moment. */
const COMMUNE: [string, (x: Ctx) => void][] = [
  ['tuileries', L.tuileries],
  ['hotel-de-ville', L.hotelDeVille],
];

function run(kit: Kit, c: CityContext, list: [string, (x: Ctx) => void][]): void {
  const x: Ctx = { kit, lite: c.lite };
  for (const [name, f] of list) {
    try {
      f(x);
    } catch (e) {
      console.error(`paris landmarks: ${name} failed`, e);
    }
  }
}

export const buildMain = (kit: Kit, c: CityContext): void => run(kit, c, MAIN);
export const buildCommune = (kit: Kit, c: CityContext): void => run(kit, c, COMMUNE);
