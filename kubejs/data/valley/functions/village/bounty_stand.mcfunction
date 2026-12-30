# The centre's special order board: run positioned at the board block (cloud village: 8 66 6).
# Posts, planks, a small roof, two lanterns, and waxed birch signs as the notices around the board.
kill @e[type=minecraft:item_frame,tag=valley_bounty_stand]
fill ~-2 ~-1 ~ ~-2 ~1 ~ minecraft:stripped_spruce_log
fill ~2 ~-1 ~ ~2 ~1 ~ minecraft:stripped_spruce_log
setblock ~-1 ~ ~ minecraft:spruce_planks
setblock ~1 ~ ~ minecraft:spruce_planks
fill ~-1 ~1 ~ ~1 ~1 ~ minecraft:spruce_planks
fill ~-2 ~2 ~ ~2 ~2 ~ minecraft:dark_oak_planks
fill ~-2 ~2 ~1 ~2 ~2 ~1 minecraft:dark_oak_stairs[facing=north]
fill ~-2 ~2 ~-1 ~2 ~2 ~-1 minecraft:dark_oak_stairs[facing=south]
setblock ~-2 ~1 ~1 minecraft:lantern[hanging=true]
setblock ~2 ~1 ~1 minecraft:lantern[hanging=true]
setblock ~ ~ ~ bountiful:bountyboard
setblock ~0 ~1 ~1 minecraft:birch_wall_sign[facing=south]{front_text:{messages:['{"text": "", "bold": false}','{"text": "특별 주문", "bold": true}','{"text": "게시판", "bold": true}','{"text": "", "bold": false}'],color:"brown",has_glowing_text:1b},is_waxed:1b}
setblock ~-1 ~1 ~1 minecraft:birch_wall_sign[facing=south]{front_text:{messages:['{"text": "", "bold": false}','{"text": "광물·유물", "bold": false}','{"text": "", "bold": false}','{"text": "", "bold": false}'],color:"black",has_glowing_text:0b},is_waxed:1b}
setblock ~1 ~1 ~1 minecraft:birch_wall_sign[facing=south]{front_text:{messages:['{"text": "", "bold": false}','{"text": "우클릭해서", "bold": false}','{"text": "주문 받기", "bold": false}','{"text": "(웅크리면 반납)", "bold": false}'],color:"black",has_glowing_text:0b},is_waxed:1b}
setblock ~-1 ~0 ~1 minecraft:birch_wall_sign[facing=south]{front_text:{messages:['{"text": "", "bold": false}','{"text": "계절 작물", "bold": false}','{"text": "", "bold": false}','{"text": "", "bold": false}'],color:"black",has_glowing_text:0b},is_waxed:1b}
setblock ~1 ~0 ~1 minecraft:birch_wall_sign[facing=south]{front_text:{messages:['{"text": "", "bold": false}','{"text": "가공품", "bold": false}','{"text": "", "bold": false}','{"text": "", "bold": false}'],color:"black",has_glowing_text:0b},is_waxed:1b}
