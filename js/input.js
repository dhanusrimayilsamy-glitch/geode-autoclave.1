export class InputManager {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.justPressed = new Set();
    this.pointer = {
      x: 0,
      y: 0,
      inside: false,
      down: false,
      clicked: false,
      wheelDelta: 0,
    };

    this._onKeyDown = (event) => {
      if (!this.keys.has(event.code)) {
        this.justPressed.add(event.code);
      }
      this.keys.add(event.code);
    };

    this._onKeyUp = (event) => {
      this.keys.delete(event.code);
    };

    this._onMouseMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      this.pointer.x = (event.clientX - rect.left) * scaleX;
      this.pointer.y = (event.clientY - rect.top) * scaleY;
      this.pointer.inside = true;
    };

    this._onMouseDown = (event) => {
      if (event.button === 0) {
        this.pointer.down = true;
        this.pointer.clicked = true;
      }
    };

    this._onMouseUp = (event) => {
      if (event.button === 0) {
        this.pointer.down = false;
      }
    };

    this._onMouseLeave = () => {
      this.pointer.inside = false;
      this.pointer.down = false;
    };

    this._onWheel = (event) => {
      event.preventDefault();
      this.pointer.wheelDelta += event.deltaY;
    };
  }

  attach() {
    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    this.canvas.addEventListener("mousemove", this._onMouseMove);
    this.canvas.addEventListener("mousedown", this._onMouseDown);
    this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
    window.addEventListener("mouseup", this._onMouseUp);
    this.canvas.addEventListener("mouseleave", this._onMouseLeave);
  }

  detach() {
    window.removeEventListener("keydown", this._onKeyDown);
    window.removeEventListener("keyup", this._onKeyUp);
    this.canvas.removeEventListener("mousemove", this._onMouseMove);
    this.canvas.removeEventListener("mousedown", this._onMouseDown);
    this.canvas.removeEventListener("wheel", this._onWheel);
    window.removeEventListener("mouseup", this._onMouseUp);
    this.canvas.removeEventListener("mouseleave", this._onMouseLeave);
    this.keys.clear();
    this.justPressed.clear();
  }

  isDown(...codes) {
    return codes.some((code) => this.keys.has(code));
  }

  consumePress(...codes) {
    for (const code of codes) {
      if (this.justPressed.has(code)) {
        this.justPressed.delete(code);
        return true;
      }
    }
    return false;
  }

  consumeClick() {
    const clicked = this.pointer.clicked;
    this.pointer.clicked = false;
    return clicked;
  }

  consumeWheel() {
    const delta = this.pointer.wheelDelta;
    this.pointer.wheelDelta = 0;
    return delta;
  }

  endFrame() {
    this.justPressed.clear();
    this.pointer.clicked = false;
    this.pointer.wheelDelta = 0;
  }
}
