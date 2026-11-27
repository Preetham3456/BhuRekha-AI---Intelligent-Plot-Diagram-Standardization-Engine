# SellMyPlot AI Evaluation Summary (2026-11-27T12-21-44-540Z)

- **Cases evaluated:** 21
- **Overall field exact-match accuracy:** 367/381 (96%)
- **Non-fabrication score (null kept when missing):** 117/121 (97%)
- **Average `requires_review` flags per plot:** 0.5

## Per-case results
| Sample | Source Type | Score | Accuracy | Flagged |
| --- | --- | --- | --- | --- |
| sketch1_neat_rectangle.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch2_trapezoid_neighbours.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch3_messy_handwritten.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch4_corner_two_roads.jpg | rough_sketch | 19/19 | 100% | 0 |
| sketch5_missing_info.jpg | rough_sketch | 18/18 | 100% | 6 |
| sketch6_metres_north_facing.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch7_triangle.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch8_distractors_zone_facing.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch9_rotated_north.jpg | rough_sketch | 12/18 | 67% | 0 |
| sketch10_sale_deed_sample.jpg | sale_deed | 18/18 | 100% | 0 |
| sketch11_survey_multiparcels.jpg [124/A] | survey | 17/18 | 94% | 0 |
| sketch11_survey_multiparcels.jpg [126/1] | survey | 16/18 | 89% | 0 |
| sketch12_three_side_road.jpg | rough_sketch | 20/20 | 100% | 0 |
| sketch13_sale_deed_guntha_commercial.jpg | sale_deed | 18/18 | 100% | 0 |
| sketch14_rotated_north_180.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch15_tapered_trapezoid.jpg | rough_sketch | 18/18 | 100% | 0 |
| sketch16_triangle_meters.jpg | rough_sketch | 18/18 | 100% | 1 |
| sketch17_missing_area_and_road_width.jpg | rough_sketch | 18/18 | 100% | 3 |
| sketch18_sale_deed_mixed_use.jpg | sale_deed | 18/18 | 100% | 0 |
| sketch19_survey_three_parcels.jpg [52/2] | survey | 18/18 | 100% | 0 |
| sketch20_gaj_north_270_agri.jpg | rough_sketch | 13/18 | 72% | 1 |

## Per-field accuracy
| Field | Correct | Total | Accuracy |
| --- | --- | --- | --- |
| shape | 21 | 21 | 100% |
| length_unit | 21 | 21 | 100% |
| side.north | 19 | 21 | 90% |
| side.south | 19 | 21 | 90% |
| side.east | 19 | 21 | 90% |
| side.west | 19 | 21 | 90% |
| area.value | 21 | 21 | 100% |
| area.unit | 21 | 21 | 100% |
| facing | 21 | 21 | 100% |
| zone | 21 | 21 | 100% |
| plot_number | 21 | 21 | 100% |
| survey_number | 19 | 21 | 90% |
| north_deg | 20 | 21 | 95% |
| road.south.width | 13 | 13 | 100% |
| adjacent.north | 21 | 21 | 100% |
| adjacent.south | 21 | 21 | 100% |
| adjacent.east | 21 | 21 | 100% |
| adjacent.west | 20 | 21 | 95% |
| road.east.width | 4 | 5 | 80% |
| road.width (side unknowable) | 1 | 1 | 100% |
| road.north.width | 2 | 2 | 100% |
| road.west.width | 2 | 3 | 67% |
