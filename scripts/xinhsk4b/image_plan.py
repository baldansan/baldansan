# -*- coding: utf-8 -*-
"""新HSK教程4下 хичээл бүрийн зургийн төлөвлөгөө: hero (16:9) + 热身 үгс (1:1). Higgsfield gpt_image_2_6 prompt.
Хэрэглээ: python3 scripts/xinhsk4b/image_plan.py → JSON (stdout)."""
import json

STYLE = "Simple clean flat vector illustration, soft warm pastel colors, plain white background, no text, no letters, no watermark, friendly educational flashcard style. "
HERO_STYLE = "Warm flat illustration in a modern textbook style for young adults, soft colors, gentle lighting, no text, no letters. Scene: "

HERO = {
 11: "a Chinese city park in the morning: lively seniors doing tai chi, dancing and singing, while a young woman and her friend watch and smile; in the background a grandmother studies on a laptop at home",
 12: "a warm family gathering at Chinese New Year: three generations around a dinner table with dumplings, a young man giving his grandmother a new sweater, red lanterns and paper cuttings on the wall",
 13: "a family visiting a wildlife park on a holiday: a child pointing at a tiger behind glass, parents smiling, and in the background mooncakes and a full moon over a reunion dinner",
 14: "a bright shopping mall during a sale: a young woman comparing two coats with a price tag, a friend giving advice, a tea shop with tea boxes nearby, shopping bags on the floor",
 15: "a confident young graduate in a job interview at a modern company office, two interviewers listening, a mirror and a fresh haircut earlier that morning, a phone showing a message notification",
 16: "a group of friends whose travel plans changed: a rainy train station platform, a crossed-out timetable, one friend checking a phone, another laughing and pointing to a new route on a map",
 17: "an evening at a gym and a sports field in China: a woman jogging on a track, a coach with a whistle, people playing table tennis, yogurt and juice on a bench",
 18: "a modern Chinese street with new technology: a courier bringing a chef's freshly cooked meal to a door, a 3D printer in a shop window, a young person filming a short video with a phone on a gimbal",
 19: "a celebration scene at a Beijing theater entrance: a young singer receiving an award on stage with flowers, a smiling teenager clapping, friends taking photos, a diary open on a table",
 20: "a journey through China: a traveler on a high-speed train looking out of the window at mountains and rivers, a tour guide with a flag, an airport security gate, and a book open on the lap",
}

# (ханз, пиньинь, монгол, англи prompt)
WORDS = {
 11: [("分数","fēnshù","оноо","a test paper marked with a perfect score and a red check mark"),("资料","zīliào","материал, баримт","a tall stack of papers and folders on a desk"),("自学","zìxué","өөрөө сурах","a person studying alone at a desk with books and a laptop at night"),("钢琴","gāngqín","төгөлдөр хуур","a black grand piano in a bright room"),("网页","wǎngyè","вэб хуудас","a laptop screen showing a web page layout with a browser window"),("家长","jiāzhǎng","эцэг эх","parents holding hands with their child at a school gate")],
 12: [("打折","dǎzhé","хямдрал","a shop shelf with a discount sale sign showing a percent symbol"),("毛衣","máoyī","ноосон цамц","a cozy knitted wool sweater folded on a table"),("鼻子","bízi","хамар","a close-up of a cartoon face with a prominent nose"),("勇敢","yǒnggǎn","зоригтой","a child standing bravely in front of a big dog with a confident pose"),("脱","tuō","тайлах (хувцас)","a person taking off a coat at the door"),("伤心","shāngxīn","гуньсан, сэтгэл шаналсан","a person sitting sadly with a tear and drooping shoulders")],
 13: [("兄弟","xiōngdì","ах дүү (эрэгтэй)","two brothers side by side, an older boy with his arm around a younger boy"),("老虎","lǎohǔ","бар","a tiger standing proudly in a forest"),("树林","shùlín","ой, шугуй","a dense green forest with tall trees and sunlight"),("葡萄","pútao","усан үзэм","a bunch of purple grapes with leaves"),("月饼","yuèbǐng","сарны боов","a round Chinese mooncake with a decorative pattern on a plate"),("喊","hǎn","хашгирах","a person shouting loudly with hands around the mouth")],
 14: [("盒子","hézi","хайрцаг","a small gift box with a lid, slightly open"),("茶叶","cháyè","цайны навч","dried tea leaves in a tin and a cup of tea"),("降价","jiàngjià","үнэ буух","a price tag with an arrow pointing down and a lower price"),("外套","wàitào","гадуур хувцас, пальто","a stylish long coat on a hanger"),("装","zhuāng","савлах, хийх","hands putting items into a cardboard box"),("抱歉","bàoqiàn","уучлаарай","a person bowing slightly with hands together apologizing")],
 15: [("工厂","gōngchǎng","үйлдвэр","a factory building with chimneys and workers at machines"),("镜子","jìngzi","толь","a person looking into a round mirror and adjusting a collar"),("理发","lǐfà","үс засуулах","a barber cutting a customer's hair in a salon"),("面试","miànshì","ярилцлага (ажлын)","a job interview with two interviewers and a candidate across a desk"),("短信","duǎnxìn","богино мессеж","a smartphone screen with a text message bubble"),("毕业生","bìyèshēng","төгсөгч","a graduate in a gown and cap holding a diploma")],
 16: [("时间表","shíjiānbiǎo","цагийн хуваарь","a weekly timetable board with colored blocks"),("观看","guānkàn","үзэх","an audience watching a performance on a stage"),("增加","zēngjiā","нэмэгдэх","a bar chart with bars rising and an arrow going up"),("早晨","zǎochen","өглөө эрт","a sunrise over a quiet street with a person jogging"),("旅行","lǚxíng","аялах","a traveler with a backpack and suitcase at a scenic viewpoint"),("失望","shīwàng","урам хугарах","a disappointed person with hands up looking at a cancelled plan on a phone")],
 17: [("酸奶","suānnǎi","тараг","a cup of yogurt with a spoon and berries"),("饼干","bǐnggān","жигнэмэг","a plate of round cookies"),("果汁","guǒzhī","жимсний шүүс","a glass of orange juice with fruit slices"),("教练","jiàoliàn","дасгалжуулагч","a sports coach with a whistle and a clipboard"),("操场","cāochǎng","спортын талбай","a school sports field with a running track"),("健身房","jiànshēnfáng","фитнес заал","a gym with treadmills and dumbbells")],
 18: [("厨师","chúshī","тогооч","a chef in a white hat cooking in a kitchen"),("推","tuī","түлхэх","a person pushing a shopping cart"),("小吃","xiǎochī","зууш, хөнгөн хоол","a street food stall with skewers and steamed buns"),("拍","pāi","зураг авах, бичлэг хийх","a young person filming with a smartphone on a small tripod"),("取","qǔ","авах (илгээмж)","a person picking up a parcel from a locker"),("3D打印机","3D dǎyìnjī","3D принтер","a 3D printer printing a small object on a desk")],
 19: [("获奖","huòjiǎng","шагнал хүртэх","a winner holding a trophy on a stage with confetti"),("庆祝","qìngzhù","тэмдэглэх, баярлах","friends celebrating with a cake, balloons and raised glasses"),("少年","shàonián","өсвөр насны хүүхэд","a cheerful teenager with a backpack"),("入口","rùkǒu","орох хаалга","an entrance gate of a theater with an arrow sign"),("歌手","gēshǒu","дуучин","a singer with a microphone on a stage"),("图片","túpiàn","зураг","a framed picture and a photo gallery icon")],
 20: [("道路","dàolù","зам","a winding road through mountains"),("堵车","dǔchē","замын түгжрэл","a traffic jam with many cars on a city road"),("导游","dǎoyóu","хөтөч","a tour guide holding a small flag leading tourists"),("安检","ānjiǎn","аюулгүйн шалгалт","an airport security checkpoint with a scanner and a tray"),("航班","hángbān","нислэг","an airplane taking off with a departures board behind"),("窗户","chuānghu","цонх","a window with curtains and a view of the sky")],
}

if __name__ == "__main__":
    out = {}
    for n, hero in HERO.items():
        out[n] = {"hero": HERO_STYLE + hero, "words": [{"zh": zh, "py": py, "mn": mn, "en": en, "prompt": STYLE + en} for zh, py, mn, en in WORDS[n]]}
    print(json.dumps(out, ensure_ascii=False, indent=1))
