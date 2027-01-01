# Puddrake comparison

Open `assets/creatures/puddrake/showcase/` after `./build.sh`. The two sides share a camera, one Blood move simulation and a clock. Drag to orbit, scroll or pinch to zoom, and pause before dragging the wipe handle across a pose. Try Face for the eyes, Run for foot contact, and Swim for the fins. Use Game for a distant camera. Detail is selected independently so the same mesh can be inspected up close.

The viewer selects form codes 100–102 and shader IDs 100–101 for the experiment. The game continues to request the original versions. Both share the original joint weights algorithm and motion solver. The experimental fins flex in the vertex shader and gaze changes in the eye shader. Skeleton shows the joint chains before vertex effects such as the water transformation.

## Reading the counters

| Detail | Current triangles | Experimental triangles | Current mesh bytes | Experimental mesh bytes |
|---|---:|---:|---:|---:|
| High | 54,876 | 26,144 | 1,609,296 | 621,696 |
| Medium | 15,588 | 8,980 | 473,456 | 226,424 |
| Low | 6,716 | 2,932 | 214,736 | 79,288 |

Mesh counts one active vertex and index buffer. Both use 32-byte vertices. The experiment uses 16-bit indices. The baked scale patch adds 349,524 bytes including mipmaps, shared across all three levels and all seeds. With that patch the high-detail model uses about 40% less storage for these resources. A single low-detail model plus the patch costs more than its original. These numbers exclude browser and driver overhead, cached meshes, scene targets and debug buffers.

Submitted counts triangle submissions, including the current renderer's conditional skin depth pass. Wireframe submits lines. Calls count creature draws only. GPU shows a moving average from asynchronous WebGL timer queries for the solid creature passes only. A dash means timing is unavailable or excluded. Wipe clips each side to a different area, so it disables timing. Use the solo modes at equal zoom and resolution for device comparisons. Neither triangle counts nor software rendering establish an iPhone frame-time improvement.
