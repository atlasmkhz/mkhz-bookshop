# 새 1층 모형 만드는 순서

서점에 쓰는 완성본은 models/next/ 에 있습니다. 이 폴더는 그것을 다시 만들 때 쓰는 스크립트입니다.
필요한 것: 파이썬 블렌더(bpy 5.3), numpy · Pillow, Node(playwright · @gltf-transform · sharp · meshoptimizer).

1. rec.cjs · occ.cjs — 지금 서점(js/cabin.js)을 띄워 가구 · 책장 · 벽의 자리를 그대로 적어 옴 (rec.json · occ.json)
2. tex.py — 나뭇결 · 깔개 · 천 무늬 그림을 만듦 (tx/)
3. build1.py (도구 kitb.py · 재질 mats.py) — 적어 온 자리에 새 가구와 벽을 지음 (b1.blend)
4. look.py night 32 1 hearth 960 — 블렌더에서 미리 보기
5. prep1.py — 굽기 좋게 한 덩어리로 합치고 빛 지도 자리를 나눔 (p1.blend)
6. bake1.py 4096 12 LV FND — 빛 세 벌(F 불 · N 등 · D 낮)을 계산 (30분~1시간)
7. pack1.py hi · pack1.py lo · probe1.py · lmpack.py · env1.py — 내보내기
8. compress.mjs raw_hi.glb room-hi.glb hi (lo 도 같이) — 그림 줄이고 압축
9. picks.cjs 0 · picks.cjs 1 · cmp.cjs — 옛 1층과 새 1층에서 같은 곳을 누르면 같은 것이 눌리는지 견줌

가구 · 식물 · 사진 재질의 원본은 Poly Haven(polyhaven.com, CC0 = 출처를 적지 않아도 자유롭게 쓸 수 있음)에서 받았습니다.
쓴 모델(m/ 폴더에 .blend 로): ArmChair_01 · CashRegister_01 · ClassicConsole_01 · CoffeeCart_01 · CoffeeTable_01 · GreenChair_01 · Lantern_01 · Ottoman_01 · Rockingchair_01 · Sofa_01 · WoodenChair_01 · WoodenTable_01 · WoodenTable_02 · WoodenTable_03 · anthurium_botany_01 · bar_chair_round_01 · brass_candleholders · brass_vase_02 · calathea_orbifolia_01 · cardboard_box_01 · carrot_cake · ceramic_vase_01 · ceramic_vase_02 · ceramic_vase_03 · chess_set · chinese_armchair · coffee_table_round_01 · croissant · dartboard · desk_lamp_arm_01 · dining_chair_02 · fancy_picture_frame_02 · food_apple_01 · gallinera_chair · gallinera_table · hanging_industrial_lamp · hanging_picture_frame_01 · hanging_picture_frame_02 · jug_01 · mantel_clock_01 · metal_stool_01 · mid_century_lounge_chair · modern_arm_chair_01 · modern_ceiling_lamp_01 · modern_coffee_table_01 · pachira_aquatica_01 · painted_wooden_chair_01 · painted_wooden_chair_02 · planter_box_01 · potted_plant_01 · potted_plant_04 · round_wooden_table_01 · round_wooden_table_02 · side_table_01 · side_table_tall_01 · small_wooden_table_01 · sofa_02 · sofa_03 · tea_set_01 · throw_pillows_01 · vintage_grandfather_clock_01 · vintage_oil_lamp · wicker_basket_01 · wicker_basket_02 · wooden_bowl_01 · wooden_crate_01 · wooden_ladder · wooden_stool_01 · wooden_stool_02 · wooden_table_02
