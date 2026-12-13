import type { Clock } from '../clock';
import type { TravelFx } from '../fx';
import type { Globe } from '../globe';
import type { LabelLayer } from '../labels';
import type { SurfacePainter } from '../texture';
import type { TimeScale } from '../timescale';
import type { Tour } from '../tour';

/** What the shell gives a timeline to work with. */
export interface TimelineContext {
  globe: Globe;
  painter: SurfacePainter;
  fx: TravelFx;
  clock: Clock;
  labels: LabelLayer;
  tour: Tour;
  year(): number;
  setYear(year: number): void;
  /** Called after every year change, including the first. */
  onYear(cb: (year: number) => void): void;
  /** The slider's range and shape, and the year to open at. */
  setScale(scale: TimeScale, startYear: number): void;
  /** Loading screen: a step description and overall progress 0..1. */
  progress(step: string, done: number): void;
  /** Escape was pressed. */
  onEscape(cb: () => void): void;
  /** The historical border snapshot on the globe changed: repaint. */
  onBorders(cb: () => void): void;
}

export interface TimelineDef {
  id: string;
  /** Older ids that still open this timeline. */
  aliases?: string[];
  title: string;
  /** "1700–2025" */
  span: string;
  summary: string;
  /** Extra words the picker's search should match. */
  keywords: string;
  /**
   * Draws its own stage instead of the Earth (the Solar System): the shell
   * then skips what belongs to the globe - historical borders, the Moon and
   * satellites, event scenes - and the clock's day and hour.
   */
  ownStage?: boolean;
  /** Set by mount when the timeline opens with an intro (Tokyo's flight down from space): the tour waits for it. */
  intro?: Promise<void>;
  /** Which border snapshot to draw for a year, where the usual (latest on or before it) is wrong for this story. */
  bordersAt?(year: number): number | null;
  mount(ctx: TimelineContext): Promise<void>;
}
