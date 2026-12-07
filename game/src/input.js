// Moonlight Cup — keyboard and mouse input.
// Keeps one plain state object the world reads each frame; nothing here
// knows about soccer, only about keys, buttons and the pointer.
(function () {
  'use strict';

  var MC = window.MoonlightCup;

  function createInput(canvas) {
    var input = {
      keys: {},            // currently held keys, by code
      pressed: {},         // keys pressed since the last frame was read
      mouseX: MC.CANVAS_W / 2,
      mouseY: MC.CANVAS_H / 2,
      mouseMovedAt: 0,    // timestamp of the last mouse move
      clicked: null,       // {x, y} of a click since the last frame, else null
      shootHeld: false,    // Space is held (charging a shot)
      shootReleased: false // Space was released since the last frame
    };

    function toGameCoords(ev) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (ev.clientX - rect.left) * (MC.CANVAS_W / rect.width),
        y: (ev.clientY - rect.top) * (MC.CANVAS_H / rect.height)
      };
    }

    window.addEventListener('keydown', function (ev) {
      if (ev.code === 'Space' || ev.code.indexOf('Arrow') === 0) ev.preventDefault();
      if (!ev.repeat) {
        input.keys[ev.code] = true;
        input.pressed[ev.code] = true;
        if (ev.code === 'Space') input.shootHeld = true;
      }
    });

    window.addEventListener('keyup', function (ev) {
      input.keys[ev.code] = false;
      if (ev.code === 'Space') {
        input.shootHeld = false;
        input.shootReleased = true;
      }
    });

    canvas.addEventListener('mousemove', function (ev) {
      var p = toGameCoords(ev);
      input.mouseX = p.x;
      input.mouseY = p.y;
      input.mouseMovedAt = performance.now();
    });

    canvas.addEventListener('mousedown', function (ev) {
      var p = toGameCoords(ev);
      input.mouseX = p.x;
      input.mouseY = p.y;
      input.mouseMovedAt = performance.now();
      input.clicked = { x: p.x, y: p.y };
    });

    // Direction the player wants to run, from WASD or the arrow keys.
    input.moveVector = function () {
      var x = 0;
      var y = 0;
      if (input.keys.KeyA || input.keys.ArrowLeft) x -= 1;
      if (input.keys.KeyD || input.keys.ArrowRight) x += 1;
      if (input.keys.KeyW || input.keys.ArrowUp) y -= 1;
      if (input.keys.KeyS || input.keys.ArrowDown) y += 1;
      if (x !== 0 && y !== 0) {
        var len = Math.sqrt(2);
        x /= len;
        y /= len;
      }
      return { x: x, y: y };
    };

    input.sprinting = function () {
      return !!(input.keys.ShiftLeft || input.keys.ShiftRight);
    };

    // True when the mouse was moved recently enough to count as aiming.
    input.mouseAiming = function (nowMs) {
      return nowMs - input.mouseMovedAt < 3000;
    };

    // Called at the end of each frame: one-shot flags reset.
    input.endFrame = function () {
      input.pressed = {};
      input.clicked = null;
      input.shootReleased = false;
    };

    return input;
  }

  MC.createInput = createInput;
})();
