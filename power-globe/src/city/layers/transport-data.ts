/**
 * The transport layer's data formats: rail.json and roads.json, an airport's
 * runways by era. The city's own data (fallback lines, lanes, airports,
 * liveries) comes through CityConfig.transport. [lon, lat] everywhere.
 */
import type { CityTransport, RailClass } from '../config';

export type LL = [number, number];

/** rail.json's kind: a RailClass, or a city's own name for one (mapped by CityTransport.kinds; Tokyo: jr, private, shinkansen). */
export type RailKind = RailClass | (string & {});

export interface RailLine {
  name: string;
  kind: RailKind;
  opened: number;
  closed: number | null;
  line: LL[];
  color: string | null;
  elevated: boolean;
}

export interface RoadLine {
  kind: 'expressway' | 'arterial';
  opened: number | null;
  /** The year it was torn down (default: still standing). */
  closed?: number;
  line: LL[];
  name?: string;
}

export interface LandData {
  land: LL[][];
  holes?: LL[][];
  rivers?: { name: string; width: number; line: LL[] }[];
}

/** An airport's runway in some years: `arrive` [threshold, far end] for landings, `depart` for take-offs (the same runway or another). Width in units. */
export interface RunwayEra {
  from: number;
  to: number;
  arrive: [LL, LL];
  depart: [LL, LL];
  width: number;
}

const CLASSES = new Set<string>(['mainline', 'commuter', 'subway', 'elevated', 'tram', 'cablecar', 'highspeed', 'monorail']);
const ALIASES: Record<string, RailClass> = { streetcar: 'tram', trolley: 'tram', metro: 'subway', underground: 'subway', el: 'elevated', railway: 'mainline', rail: 'mainline', 'cable car': 'cablecar', funicular: 'cablecar', 'high-speed': 'highspeed' };

/** What a rail.json kind is drawn as: the city's mapping, a class by name, or a commuter line. */
export function railClass(kind: string, cfg?: CityTransport): RailClass {
  const own = cfg?.kinds?.[kind];
  if (own) return own;
  if (CLASSES.has(kind)) return kind as RailClass;
  return ALIASES[kind] ?? 'commuter';
}
