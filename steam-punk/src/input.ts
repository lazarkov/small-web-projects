/** Keyboard state: held keys plus keys pressed since the last `endFrame`. */
export class Input {
  private held = new Set<string>();
  private pressed = new Set<string>();
  /** Last typed printable character (for typing the fighter's name). */
  typed: string[] = [];

  constructor() {
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
      if (e.key.length === 1) this.typed.push(e.key);
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());
  }

  down(...codes: string[]): boolean { return codes.some((c) => this.held.has(c)); }
  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  endFrame(): void { this.pressed.clear(); this.typed.length = 0; }

  /** Movement axes from WASD / arrows: x right, y down (screen space). */
  axes(): [number, number] {
    const x = (this.down('KeyD', 'ArrowRight') ? 1 : 0) - (this.down('KeyA', 'ArrowLeft') ? 1 : 0);
    const y = (this.down('KeyS', 'ArrowDown') ? 1 : 0) - (this.down('KeyW', 'ArrowUp') ? 1 : 0);
    return [x, y];
  }
}
