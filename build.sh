#!/bin/sh
cd "$(dirname "$0")" && cat src/a_head.html src/b_body.html src/c_data.js src/d_scene.js src/e0_audio.js src/e_fight.js src/f_match.js src/g_ui.js src/h_loop.js src/z_tail.html > index.html && wc -c index.html
