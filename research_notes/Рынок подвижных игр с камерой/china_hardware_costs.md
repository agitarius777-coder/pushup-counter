# Китай/Азия: AI体感 (камерные «motion sensing») ТВ-устройства, себестоимость white-label приставки и on-device pose estimation

> Дата исследования: 17.12.2026. Курс для пересчёта (допущение, не из источника): ~7,1 CNY за 1 USD — все USD-эквиваленты в скобках ориентировочные.
> Ограничение среды: многие китайские сайты (ifeng, yicai, tmtpost, 36kr, sina, seeed sensecraft, ai.google.dev, developers.google.com) не открывались через WebFetch в этой сессии — по ним использованы сниппеты поисковой выдачи. Страницы GitHub читались напрямую.

## 1. Китайские продукты: камерные体感-приставки и ТВ с AI-камерой (названия, функции, цены, масштаб, экспорт)

### Takeaway
В Китае рынок уже сформирован в трёх формах: (а) отдельные «AI体感成长主机» для детей 3–12 лет за 1 800–3 400 CNY (Youdoo Box от 创想悦动 при поддержке 创维数字/Skyworth Digital, 运动宇宙); (б) ТВ со встроенной/фирменной AI-камерой и предустановленными体感-играми (Huawei Vision, Hisense, Coocaa/Skyworth, TCL) — фича «бесплатно в комплекте» к ТВ за 4 500–6 500 CNY; (в) экспортные white-label «AI motion consoles» (Kinhank MotionX и множество почти идентичных ребрендов на Amazon за ~$170–200). Ключевой факт для конкуренции: американский лидер категории Nex Playground (1 млн+ устройств) производится в Китае компанией Skyworth Digital — т.е. цепочка поставок для такого продукта в Китае уже существует.

### Cited Findings

**Отдельные AI体感-приставки (Китай)**
- **Youdoo Box / 悦动元气机** (компания 创想悦动): презентация 05.07.2026 в Чжухае (Chimelong); позиционирование «AI体感成长主机» — между игровой консолью и «学习机», для детей 3–12 лет и семей; без контроллеров и носимых датчиков — играют телом перед ТВ — [Sohu](https://www.sohu.com/a/1046354769_104421); [GeekPark](https://www.geekpark.net/news/366881); [Huxiu](https://www.huxiu.com/brief/292954.html)
- Цены Youdoo Box: 畅享版 2 399 CNY (старт 1 999 CNY ≈ $280); 旗舰版 2 999 CNY (старт 2 399); 典藏版 3 999 CNY (старт 3 399 ≈ $480) — [Zhihu](https://zhuanlan.zhihu.com/p/2057570139214722606); [Huxiu](https://www.huxiu.com/brief/292954.html)
- Контент Youdoo Box: 27 игр на старте, партнёрства с 17 IP, 40+ игр в разработке; подписочная модель в найденных материалах не упоминается — [Sohu](https://www.sohu.com/a/1046354769_104421); [创投界](https://www.136n.com/news/2026/0705/32225.html)
- Технология Youdoo Box: движок «观妙» 3.0 — распознавание 18 суставов скелета и 21 точки жестов кисти в реальном времени — [Sohu](https://www.sohu.com/a/1046354769_104421)
- Масштаб: офлайн-предзаказы на запуске — 15 270 шт. («预售破1.5万台»); данных о фактических продажах после запуска не найдено — [ifeng (заголовок)](https://finance.ifeng.com/c/8ucGnUk0xbS); [Baidu Baike](https://baike.baidu.com/item/Youdoo%20Box/68382549)
- Роль Skyworth/创维数字: стратегический инвестор и дистрибуция по всем каналам (розница, B2B) — [ifeng tech](https://tech.ifeng.com/c/8uVTcaBpxJi); [Yicai](https://www.yicai.com/news/103261068.html)
- **运动宇宙 (Sport Universe) AI体感运动主机**: собственная система визуального распознавания, без контроллеров/носимых устройств; фиксирует бег, прыжки, взмахи рук, уклонения; встроенное «体测» (оценка физподготовки, баланса, координации) и запись данных; для 3–12+ лет — [China Daily (CN)](https://cn.chinadaily.com.cn/a/202508/01/WS688c475da310a07bb590b5e5.html); [Shenzhen News, 08.2026](https://www.sznews.com/news/content/2026-08/28/content_32158665.htm); [ifeng tech](https://tech.ifeng.com/c/8wAdFdydCeN)
- Цена 运动宇宙: «от ~1 799 CNY» (≈ $250) по агрегатору SMZDM; официальную цену подтвердить не удалось — [SMZDM wiki](https://wiki.smzdm.com/list/kq9wle9/)
- **小霸王 (Subor)**: актуальная модель A20 «运动健身AR体感» — НЕ камерная, а с двумя геймпадами, 体感-пистолетом и танцевальным ковриком; 531 CNY в фирменном магазине JD — [ZOL/JD](https://jd.zol.com.cn/810/8108912.html); по SMZDM «от ~288 CNY» (расхождение цен) — [SMZDM wiki](https://wiki.smzdm.com/list/kq9wle9/). Старая модель G90 Pro использовала 3D-камеру и 117 «影像感应» игр — [maigoo](https://m.maigoo.com/news/572524.html)

**ТВ с AI-камерой и体感-играми (Китай)**
- Huawei Vision智慧屏 3 — первая модель серии с AI-камерой; 65" — 4 499 CNY, 75" — 5 999 CNY; поддержка体感-игр («沙滩水果», «地铁跑酷»), в фитнесе — одновременное распознавание 3 человек — [IT之家](https://www.ithome.com/0/693/580.htm); [Zhihu](https://www.zhihu.com/question/601652711)
- Huawei 智慧屏 S3 Pro: отдельный AI-vision чип, распознавание 30 суставов, ультраширокая камера 115°, AI-фитнес и AI体感-игры; 65" — 5 999 CNY, 75" — 7 999 CNY (2023) — [C114](https://m.c114.com.cn/w51-1229358.html)
- Текущие цены Huawei: Vision 6 от 6 499 CNY, Vision 5 от 5 499 CNY (мультипользовательские体感-игры, связка с часами и тренажёрами, «60+ устройств») — [Huawei Vision 6](https://consumer.huawei.com/cn/visions/vision-6/); [Huawei Vision 5](https://consumer.huawei.com/cn/visions/huawei-vision/5/)
- Hisense E7H: AI-камера, поддержка «双人体感游戏» (2 игрока), акционная цена 5 499 CNY (65"); там же TCL Q8E (4 699), Sharp U Pro (5 499), Huawei V55 (5 299) — все с AI-камерой — [ZNDS](https://n.znds.com/article/61417.html)
- Coocaa/Skyworth (酷开): Coocaa Max 86" — встроенные бесплатные AI体感-игры и AI-фитнес через камеру — [ifanr](https://www.ifanr.com/tangzhiapp/1448567); Skyworth G71 — HD AI-камера + 酷开系统 7.0 для体感-игр и видеозвонков — [Sina 众测](https://zhongce.sina.com.cn/iframe/report/view/6994)
- TCL C-series AI TV camera — внешняя AI-камера с двойным складным креплением, совместима с разными ТВ TCL, функции: жестовое управление,体感-игры, домашний присмотр; цена на странице не указана — [TCL](https://www.tcl.com/cn/zh/tcl-design/tcl-design-awards/tcl-ai-tv-camera-c-series)
- Xiaomi: в найденных материалах体感 реализовано через 6-осевой датчик Bosch в пульте, а не камерой — [mi.com](https://www.mi.com/tvzj/miui/)

**Экспортные китайские white-label «AI motion consoles»**
- Kinhank MotionX: анонс 08.08.2025 (пресс-релиз) — [Digital Journal](https://www.digitaljournal.com/pr/news/insights-news-wire/kinhank-unveils-motion-x-revolutionary-1906328303.html); в другом релизе — Пекин, 21.08.2025 — [Yahoo Finance](https://finance.yahoo.com/news/kinhank-launches-motionx-family-friendly-033900192.html) (расхождение дат)
- Kinhank MotionX: цена $169,99 по обзору — [AndroidPCTV](https://androidpctv.com/kinhank-motion-x/); $199 у реселлера — [reach.dog](https://reach.dog/shop/kinhank-retrogame/products/kinhank-motion-x); 89,9 KWD (было 99,9) в Кувейте — [itcare](https://ar.itcare.com/products/kinhank-motionx-game-console-red)
- Kinhank MotionX железо: «ARM Cortex-A SoC, KinhankOS» (модель чипа не названа); Android-based TV box по немецкому обзору; камера заявлена как «AI 3D depth-sensing» (маркетинг, не верифицировано); физическая шторка объектива — [reach.dog](https://reach.dog/shop/retrogamepi/products/kinhank-motionx-ai-motion-gaming-console-for-family-fun); [WinFuture](https://winfuture.de/videos/Hardware/Kinhank-Motion-X-Android-Spielkonsole-mit-Gestensteuerung-im-Test-28181.html); [AIthority](https://aithority.com/machine-learning/kinhank-launches-motionx-a-family-friendly-ai-motion-sensing-game-console/)
- Количество игр по разным листингам 20+ / 41 / 50 / 60; часть игр — по подписке «Fun Pass», интернет нужен для подписки и обновлений; в заголовке Amazon-листинга — «CPC-Certified» (сертификат детского товара США) — [Amazon B0FK9PQG46](https://www.amazon.com/Kinhank-MotionX-Console-Subscription-CPC-Certified-Exercise/dp/B0FK9PQG46); [Amazon B0GKQXQCQ9](https://www.amazon.com/KINHANK-Interactive-Controller-Free-Included-Exercise/dp/B0GKQXQCQ9); [Shopabunda](https://www.shopabunda.com/products/motionx-active-game-console-with-41-motion-games-for-kids-family-ai-active-game-play-system-no-subscription-continuously-updated-plug-play-great-for-gaming-nights-parties-and-playdates)
- На Amazon есть несколько почти одинаковых «Motion Game Console with AI Tracking» (3–9 лет; 34 игры = 13 motion + 11 puzzle + 10 classic; «видео с камеры не загружается в облако», шторка в комплекте) — [Amazon B0HCBSXNC4](https://us.amazon.com/Console-Tracking-Preloaded-Playdates-Birthday/dp/B0HCBSXNC4); [Amazon B0HDNS74D2](https://www.amazon.com/Motion-Gaming-Console-Kids-Families/dp/B0HDNS74D2); [Amazon B0FX3VGPVL](https://www.amazon.com/Subscription-Controller-Free-Physical-Activity-Interactive/dp/B0FX3VGPVL)

**Nex Playground — китайское производство**
- Nex Playground: >1 млн проданных устройств за всё время; Series E $150M (лид — Baillie Gifford и BAI Capital; участие NBA Investments, Logitech и др.) + кредитная линия JPMorgan — [GameDev.net](https://gamedev.net/news/5804-nex-playground-announces-150m-in-new-funding-as-hardware-sales-pass-one-million/); [The Intelligent](https://theintelligent.co.uk/videogames/2026/nex-playground-raises-150-million-after-passing-one-million-units-sold)
- Продажи по годам (данные компании, не аудированные): ~5 тыс. (2023) → ~150 тыс. (2024) → >650 тыс. (2025) — [FourWeekMBA](https://fourweekmba.com/ai-nex-playground-jpmorgan-150m-working-capital-hardware-growth/); ~600 тыс. и 4× г/г по The Game Business — [ResetEra](https://www.resetera.com/threads/nex-playground-600k-units-sold-in-2025-4x-increase-yoy-famous-game-dev-studios-interested-releases-2026-in-more-countries-the-game-business.1392265/)
- Производство: «engineered and manufactured in collaboration with Skyworth Digital» (релиз 2023); 36Kr называет Skyworth Digital ODM «миллионов» консолей Nex; заявление об эксклюзиве Skyworth на глобальное производство не верифицировано первоисточником — [BusinessWire 2023](https://businesswire.com/news/home/20230713556021/en/Preorders-for-Nex-Playground-Go-Live-Transforming-Family-Time-in-the-Living-Room); [36Kr EN](https://eu.36kr.com/en/p/3992601999653895)
- Планы Nex: Германия — позже в 2026, Япония и Корея — 2027; диверсификация производства Мексика/Китай из-за тарифов и дефицита компонентов — [daily.dev](https://daily.dev/posts/nex-playground-raises-150-million-passes-one-million-units-sold-and-eyes-europe-and-asia-expansio-5noiyhjcb); [FourWeekMBA](https://fourweekmba.com/ai-nex-playground-jpmorgan-150m-working-capital-hardware-growth/)

**Россия/СНГ**
- Русскоязычные медиа (3DNews, kod.ru, VGTimes, dgl.ru, thecode.media) в 2026 активно пишут о Nex Playground, но карточек Nex/китайских AI体感-приставок на Ozon/Wildberries поиском не найдено — [3DNews](https://3dnews.ru/609425); [kod.ru](https://kod.ru/chto-takoe-nex-playground); [VGTimes](https://vgtimes.ru/tech-and-hardware/158905-ustroystvo-kotoroe-uzhe-obgonyalo-ps5-po-prodazham-snova-stalo-hitom.html); [dgl.ru](https://www.dgl.ru/reviews/obzor-nex-playground-konsol-dlya-semyi.html)
- Альтернатива для малышей — LeapFrog LeapMove (камера, HDMI, ~25 обучающих игр, 4–7 лет, ~$70) — [Notebookcheck RU](https://www.notebookcheck-ru.com/Detskaja-obrazovatelnaja-videoigrovaja-sistema-LeapFrog-LeapMove-osnovannaja-na-dvizhenii-postupit-v-prodazhu-po-cene-70.1077421.0.html)

### Inferences
- В Китае ценовой «потолок» для детской AI体感-приставки ~2 000–3 400 CNY ($280–480), «нижний сегмент» ~1 800 CNY; при этом крупные бренды ТВ (Huawei, Hisense, Coocaa, TCL) дают体感-игры бесплатно как фичу камеры ТВ — значит, внутри Китая отдельной приставке приходится конкурировать с «бесплатным» и продавать через контент/образовательную ценность (Youdoo позиционируется как «成长», не как игра).
- Наличие нескольких почти идентичных ребрендов на Amazon (Kinhank и безымянные «Motion Game Console with AI Tracking») с одинаковыми описаниями (шторка, on-device обработка, 34–60 игр) сильно указывает на то, что в Шэньчжэне существует готовый ODM-продукт «AI motion console», который можно купить под своим брендом. Это самый быстрый путь к железу для стартапа — но поставщика нужно найти напрямую (1688/Alibaba/Global Sources); в открытой выдаче он не найден.
- Skyworth Digital — естественный кандидат-производитель/партнёр (делает Nex, инвестирует в Youdoo), но для стартапа с MOQ 100–1 000 он почти наверняка слишком крупный (не проверено).
- Российский рынок такими устройствами, судя по выдаче, не насыщен; это окно возможностей, но и сигнал, что спрос не проверен.

### Gaps
- Не удалось открыть полные статьи ifeng/yicai/tmtpost/36kr (сетевые ограничения) — нет деталей о BOM/себестоимости Nex/Youdoo, объёмах китайского рынка 体感 и о модели монетизации Youdoo.
- Не найдены: цена фирменной AI-камеры Coocaa/Hisense/TCL как отдельного аксессуара; продукты 当贝 (Dangbei) с камерой для体感; Tencent-проекты в этой нише.
- Не найдено AliExpress-листингов «AI体感游戏机» с продажами в РФ/СНГ; продажи Kinhank MotionX (количество) неизвестны.
- Официальная цена 运动宇宙 и 小霸王 (288 vs 531 CNY — расхождение) требуют проверки на JD.

## 2. White-label/OEM: Android TV-бокс с NPU + USB-камера — цены, MOQ, кастомизация, оценка BOM

### Takeaway
Готовые RK3566-боксы (NPU ~0,8–1 TOPS класса) продаются от ~$11–30 за штуку при MOQ 1–2 шт., с нанесением логотипа на корпус от 200 шт. и брендированной упаковкой от 500 шт.; 1080p UVC-камеры с углом 100–130° доступны у OEM-производителей (розница ~$20 за штуку). Ориентировочная себестоимость «бокс + камера» — порядка $30–60 на заводе (оценка), но открытых оптовых прайсов на камеры и цен на кастомный корпус найти не удалось.

### Cited Findings
- HK1 Rbox R2 (RK3566): $11–30, MOQ 1 шт., «без ограничения MOQ» — [Made-in-China](https://m.made-in-china.com/product/HK1-Rbox-R2-Android-11-IPTV-TV-Box-Rk3566-Rockchip-Smart-WiFi-8K-Set-Top-Box-2062940095.html)
- Qunshi Tech HK1 Rbox R2 (RK3566): $25–55, MOQ 2 шт.; **печать логотипа на корпусе — MOQ 200 шт.; кастомная упаковка — MOQ 500 шт.** — [Qunshi / Made-in-China](https://qunshitech.en.made-in-china.com/product/DQzrhoMJhcWO/China-HK1-Rbox-R2-Qunshi-Tech-Rk3566-TV-Box-Certified-Game-4K-HD-Box-Vontar-Indian-5g-Price-Android-Controle-TV-Box.html)
- Alibaba-гайд (по виду автосгенерированный): RK3566 «MK888-style» боксы $8,88–22,50/шт. при MOQ 50–500 — [Alibaba MK888 guide](https://electronics.alibaba.com/buyingguides/mk888-tv-box-guide-what%E2%80%99s-worth-buying-in-2026)
- X96 X6 RK3566 4/64 ГБ (Quweilai): OEM — кастомный пульт, OTA-обновления, кастомная материнская плата и корпус, «10+ лет опыта кастомизации»; цена не указана — [tvbox-manufacturer.com](https://www.tvbox-manufacturer.com/product/x96-x6-rk3566-tv-box/); листинг X96 X6 RK3566 4/8 ГБ RAM на Alibaba — [Alibaba](https://www.alibaba.com/suppliersubdomainalibabacom/product-detail/RK3566-TV-Box-Android-11-X96_1600438658533.html)
- Shenzhen Elebao: OEM/ODM Android TV-боксов 10+ лет, MOQ от 100 шт. в листинге; по Alibaba MOQ у разных поставщиков от 1 до 500 шт. — [Elebao / Global Sources](https://elebaotec.manufacturer.globalsources.com/company-profile_6008851850647.htm); [Alibaba suppliers](https://electronics.alibaba.com/supplier/android-tv-box-suppliers)
- USB UVC-камеры: Seeed ET-S231 — 1080p, 90° или 120° DFOV — [Seeed](https://www.seeedstudio.com/ET-S231-120-USB-Camera-p-6683.html); Hampo — 1080p, 130°, UVC plug-and-play, OEM/ODM — [Hampo / Made-in-China](https://hampotech.en.made-in-china.com/product/LAMRbYDrsBVQ/China-Hampo-OEM-1080P-Full-HD-130degree-Wide-Angle-Lens-USB-Camera-Module.html); OpenELAB OV2710 1080p — объективы 68°–170° или кастом, опт по запросу — [OpenELAB](https://openelab.io/products/1080p-usb-camera); Arducam A708 — 120° DFOV, 12MP HDR, USB2 UVC — [Arducam](https://www.arducam.com/arducam-1080p-ultra-low-light-100-degree-wide-angle-usb2-uvc-camera-module.html)
- Единственная явная цена камеры в выдаче: 120° модуль OV2643 (2MP, не 1080p) — $21,48 за 1 шт. в рознице (Newegg, доставка из Китая); цифра из сниппета поиска, какой именно из нескольких Newegg-листингов — не зафиксировано, напр. [Newegg](https://www.newegg.com/p/3C6-01BP-003J1)
- RK3576 и RK3588 дают в 3+ раза больше NPU-производительности на pose-модели, чем RK3566 (см. раздел 3) — [rknn_model_zoo](https://github.com/airockchip/rknn_model_zoo)

### Inferences
- **Оценка BOM/landed cost (ОЦЕНКА, не из одного источника):**
  - RK3566 бокс 4 ГБ RAM (с пультом, БП, HDMI): ~$18–35 при 100–1 000 шт. (по диапазонам $11–55 из листингов выше);
  - 1080p wide-angle UVC-камера с креплением на ТВ: ~$8–20 (розница $21 → опт обычно ниже, но оптовых прайсов не найдено);
  - логотип на корпусе (MOQ 200) + брендированная коробка (MOQ 500): стоимость не найдена, предположительно единицы долларов на штуку;
  - Итого EXW: ~$30–60; с доставкой в РФ, пошлинами/НДС, сертификацией (амортизация) и браком — грубо ~$45–90 за комплект на 500–1 000 шт.
- Для 2–4 игроков и запаса по FPS разумно закладывать RK3576 (или RK3588), а не RK3566 — цены RK3576-боксов в выдаче не найдены, вероятно выше RK3566 (не проверено).
- Самый дешёвый путь к прототипу: купить 5–10 образцов разных RK3566/RK3576-боксов (MOQ 1) + 2–3 модели UVC-камер, проверить совместимость камеры с Android-сборкой бокса (UVC-поддержка в прошивке не гарантирована на дешёвых боксах — не проверено).
- Кастомный пластиковый корпус (собственная пресс-форма) в найденных источниках не оценён; реалистично начинать с «стокового» корпуса + логотип (MOQ 200).

### Gaps
- Цены на 1688 (в юанях) не удалось получить: 1688 и большинство китайских маркетплейсов не открывались/не индексируются по запросу.
- Не найдены: оптовые прайсы на UVC-камеры при 100–1 000 шт.; стоимость пресс-формы для корпуса; цены RK3576-ТВ-боксов; цены ODM «AI motion console» (а-ля Kinhank) для white-label.
- В выдаче также фигурировал промышленный RK3566 signage-бокс из Гуанчжоу за $79–99 (MOQ 1, OEM) — точный URL не зафиксирован; промышленный класс заметно дороже ТВ-боксов.
- В выдаче фигурировала лестница цен X96 X6 RK3566 (≈ £31,81 при 1–49 шт. → ≈ £19,92 при 100 000+), но точный URL-источник не удалось зафиксировать — использовать только как ориентир.

## 3. On-device pose estimation на дешёвом железе: FPS, мультиперсон, латентность, лицензии

### Takeaway
Технически задача решена: YOLOv8n-pose (мультиперсон «из коробки», одна модель) идёт на RK3566 ~23 FPS, на RK3576 ~75 FPS, на RK3588 ~58 FPS (одно ядро NPU, 640×640 INT8, без пре/постобработки) по официальному Rockchip Model Zoo. Но для коммерческого закрытого продукта модели Ultralytics (YOLOv8/11/26) — это AGPL-3.0 либо платная Enterprise-лицензия (цена по запросу). Юридически «чистые» альтернативы: Google MediaPipe Pose (Apache-2.0), MoveNet MultiPose (Apache-2.0, до 6 человек), RTMPose/RTMO из MMPose (Apache-2.0).

### Cited Findings

**FPS на Rockchip NPU**
- Официальный rknn_model_zoo (Apache-2.0), yolov8n-pose 640×640 INT8: RK3566/RK3568 — 23,7 FPS; RK3562 — 32,4; RK3576 (1 ядро) — 75,0; RK3588 (1 ядро) — 58,3. Замер при максимальной частоте NPU, только инференс, без пре/постобработки — [rknn_model_zoo](https://github.com/airockchip/rknn_model_zoo)
- Для сравнения там же: yolov8n (детекция) RK3566 — 35,1 FPS, RK3588 — 76,3 — [rknn_model_zoo](https://github.com/airockchip/rknn_model_zoo)
- Сторонние копии той же таблицы дают 22,6 / 31,0 / 55,9 / 66,8 FPS (RK3566/RK3562/RK3588/RK3576) — небольшие расхождения версий — по сниппету выдачи; Seeed: yolov8n-pose на RK3588 W8A8 640×640 — 64,0 FPS одно ядро, 170,7 FPS все 3 ядра (без пре/постобработки) — [Seeed SenseCraft](https://sensecraft.seeed.cc/ai-lab/tutorials/rk/benchmark/cv); edgeaistack: 46,4 FPS INT8 RK3588 — [edgeaistack](https://edgeaistack.ai/benchmarks/rk3588-npu/yolov8-pose/n/)
- Практика RK3588 (Orange Pi 5): YOLOv8n-pose 320×320 ~35 мс против ~60 мс на 640×640 (≈1,7× быстрее) — [GitHub abelov1-nsu/pose-recognition-rk3588](https://github.com/abelov1-nsu/pose-recognition-rk3588); Advantech: yolov8_pose ~25 FPS на видеофайлах (end-to-end) — [Advantech Edge AI SDK](https://docs.aim-linux.advantech.com/docs/processors/rockchip/RK3588/Edge_AI_SDK_ASR-A501/edge_ai/Rknn_SDK); go-rknnlite пример: ~30,2 мс на инференс yolov8n-pose на RK3588 — [go-rknnlite](https://pkg.go.dev/github.com/swdee/go-rknnlite/example/yolov8-pose)

**Альтернативные модели (лицензии Apache-2.0)**
- RTMPose (MMPose): мобильный Snapdragon 865, ncnn-FP16, 256×192 — RTMPose-t 9,02 мс, -s 13,89 мс, -m 26,44 мс, -l 45,37 мс; RTMPose-s «70+ FPS на Snapdragon 865», 72,2% AP COCO — [MMPose RTMPose](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose)
- RTMPose — top-down (нужен детектор людей): пайплайн RTMDet-nano (320×320) + RTMPose-s — 16,7 мс на CPU i7-11700 (ONNXRuntime) при детекции раз в 5 кадров; MMDeploy содержит конфиги RKNN-fp16, ncnn (есть Android-примеры) — [MMPose RTMPose](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose); экспорт в RKNN заявлен в статье — [arXiv 2303.07399](https://arxiv.org/abs/2303.07399v2)
- RTMO: one-stage мультиперсон (без отдельного детектора), быстрее RTMPose при >4 людях в кадре; RTMO-s 8,9 мс (V100, ONNXRuntime), вход 640×640 (RTMO-t — 416×416); RKNN/мобильный деплой не упоминается — [MMPose RTMO](https://github.com/open-mmlab/mmpose/tree/main/projects/rtmo)
- MMPose — лицензия Apache-2.0 — [MMPose](https://github.com/open-mmlab/mmpose)
- MediaPipe — лицензия Apache-2.0 — [MediaPipe GitHub](https://github.com/google-ai-edge/mediapipe)
- MediaPipe Pose Landmarker: параметр `num_poses` (по умолчанию 1) — максимум поз; модели lite/full/heavy (детектор 224×224, landmark-модель 256×256); в LIVE_STREAM режиме кадры отбрасываются при загрузке для низкой задержки — [MediaPipe Pose Landmarker docs](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Python); [Android guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/android?authuser=2)
- MediaPipe: по issue на GitHub, на macOS/Python разницы CPU vs GPU по скорости нет (mediapipe 0.10.31) — на Android может отличаться — [GitHub issue #6216](https://github.com/google-ai-edge/mediapipe/issues/6216)
- MoveNet MultiPose (Lightning): до 6 человек в кадре — [PeekingDuck docs](https://peekingduck.readthedocs.io/en/stable/_modules/model/movenet.html); лицензия Apache-2.0 по сторонним карточкам — [HF AMD MoveNet](https://huggingface.co/amd/movenet/raw/main/README.md); модель-карта Google — [MoveNet.MultiPose Model Card](https://storage.googleapis.com/movenet/MoveNet.MultiPose%20Model%20Card.pdf)

**Лицензия Ultralytics (критично)**
- Модели Ultralytics YOLO бесплатны по AGPL-3.0 только при открытии исходников всего проекта; AGPL распространяется и на код обучения, и на обученные им модели; для закрытого коммерческого продукта нужна Enterprise License — [Ultralytics License](https://www.ultralytics.com/license); [Ultralytics blog](https://www.ultralytics.com/blog/is-yolo-free-for-commercial-use)
- Цена Enterprise публично не указана — форма запроса — [Ultralytics request](https://www.ultralytics.com/request-license); Roboflow — авторизованный лицензиар Ultralytics (снятие AGPL для кастомных моделей) — [Roboflow](https://roboflow.com/ultralytics)

### Inferences
- **RK3566** (самый дешёвый бокс) — пограничен: ~24 FPS только на инференс YOLOv8n-pose 640; с пре/постобработкой и рендерингом игры end-to-end, вероятно, 15–20 FPS. Снижение входа до 320–416 даёт запас (по аналогии с 1,7× на RK3588). Для детских игр (прыжки, взмахи) 15–20 FPS терпимо, для ритм-игр — впритык.
- **RK3576** — «золотая середина»: 75 FPS на одном ядре NPU — хватает на 2–4 человека, трекинг и запас.
- Модели в rknn_model_zoo — это веса Ultralytics: репозиторий под Apache-2.0, но сами YOLOv8-веса, по позиции Ultralytics, подпадают под AGPL-3.0. Для коммерции — либо купить лицензию, либо перейти на RTMO/RTMPose (MMPose, Apache-2.0) или MoveNet MultiPose/MediaPipe (Apache-2.0) и конвертировать в RKNN самостоятельно.
- MediaPipe при `num_poses`>1 запускает landmark-модель на каждого человека — латентность растёт линейно с числом игроков (архитектурный вывод, не замер). Для 2–4 человек лучше one-stage модели (YOLO-pose, RTMO, MoveNet MultiPose), у которых стоимость почти не зависит от числа людей.

### Gaps
- Нет опубликованных замеров RTMPose/RTMO/MoveNet на RK3566/RK3576 NPU — нужно мерить самим (конвертация через RKNN-Toolkit2).
- Нет официальных цифр латентности MediaPipe lite/full/heavy на Android GPU (страница с бенчмарками не открылась).
- Цена Ultralytics Enterprise неизвестна (только по запросу).
- Не проверено качество распознавания детей 3–6 лет (рост, пропорции) — открытые датасеты (COCO) смещены к взрослым.

## 4. Альтернатива без своего железа: существующий Android TV / телефон как камера

### Takeaway
Китайский рынок показывает два «бесжелезных» пути: (а) приложение на ТВ, у которых уже есть AI-камера (Huawei, Hisense, TCL, Coocaa — там体感-игры уже встроены), и (б) телефон как камера + ТВ как экран (приложение 酷玩AI), но последнее имеет плохие отзывы. Для массового рынка РФ, где ТВ с камерой редки, отдельная камера всё равно нужна.

### Cited Findings
- 酷玩AI: телефон снимает скелет игрока и управляет体感-игрой на ТВ; рейтинг в App Store CN — 2,6/5 — [App Store CN](https://apps.apple.com/cn/app/1563847751)
- В Китае AI-камеры есть в массовых ТВ 4 700–5 500 CNY (TCL Q8E, Hisense E7H, Sharp U Pro, Huawei V55); Hisense E7H поддерживает игры вдвоём — [ZNDS](https://n.znds.com/article/61417.html)
- TCL продаёт внешнюю AI-камеру C-series под свои ТВ (体感 + жесты) — [TCL](https://www.tcl.com/cn/zh/tcl-design/tcl-design-awards/tcl-ai-tv-camera-c-series)
- MediaPipe Pose Landmarker официально поддерживает Android (Tasks API) и Web — [Android guide](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/android?authuser=2); [Web](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker?tab=Web)
- Распознавание у камерных консолей чувствительно к освещению (отзывы о Nex Playground) — [thecode.media](https://thecode.media/vyshla-nex-playground-pristavka-dlya-teh-kto-ustal-sidet-na-divane/)

### Inferences
- MVP можно сделать как Android-приложение (телефон/планшет на штативе перед ТВ + трансляция на ТВ через Chromecast/Miracast или приложение-компаньон на Android TV), используя MediaPipe/RTMPose под Apache-2.0 — нулевые капзатраты на железо, проверка спроса до заказа боксов. Минусы: задержка трансляции, неудобство установки телефона, низкие оценки аналога (酷玩AI 2,6/5).
- Второй вариант MVP — приложение для Android TV-боксов + любая USB-веб-камера (UVC): требует проверки поддержки UVC в конкретных прошивках.

### Gaps
- Не найдено данных о доле ТВ с камерами в РФ; не найдено информации о поддержке UVC-камер в Android TV/Google TV (официальная документация не открывалась).
- Нет замеров задержки «телефон → ТВ» для игр в реальном времени.

## 5. Сертификация и экспорт (CE/FCC/EAC, детские товары)

### Takeaway
Шэньчжэньские OEM-производители ТВ-боксов обычно заявляют CE/FCC/RoHS, но сведений о готовых сертификатах ЕАЭС (EAC) у них не найдено — EAC стартапу, вероятно, придётся оформлять самостоятельно через импортёра/заявителя в РФ. Для США детские устройства идут с CPC (пример — Kinhank MotionX).

### Cited Findings
- Shenzhen Uuvision: CE, FCC, RoHS, собственный R&D, OEM/ODM Android TV-боксов — [Uuvision / Global Sources](https://uuvision.manufacturer.globalsources.com/company-profile_6008851703804.htm)
- Ни в одном найденном профиле поставщика EAC не упоминается — по результатам поиска ([Made-in-China factory list](https://www.made-in-china.com/factory/android-tv-boxes.html); [Alibaba suppliers](https://electronics.alibaba.com/supplier/android-tv-box-suppliers))
- Kinhank MotionX позиционируется как «CPC-Certified» (Children's Product Certificate, США) — [Amazon](https://www.amazon.com/Kinhank-MotionX-Console-Subscription-CPC-Certified-Exercise/dp/B0FK9PQG46)
- Приватность как продающий аргумент: on-device обработка, видео не уходит в облако, физическая шторка/выключатель камеры — [Amazon B0HCBSXNC4](https://us.amazon.com/Console-Tracking-Preloaded-Playdates-Birthday/dp/B0HCBSXNC4); [AndroidPCTV](https://androidpctv.com/kinhank-motion-x/)
- Google-сертифицированные («licensed Google TV», Android 14) боксы предлагаются OEM-фабриками отдельно от «AOSP»-боксов — [Global Sources](https://www.globalsources.com/HD-set/Android-Tv-Box-1237721202p.htm)

### Inferences
- Для РФ потребуются как минимум декларации/сертификаты ТР ТС по ЭМС и низковольтному оборудованию, а для Wi-Fi — проверка требований к радиоустройствам; если устройство позиционируется как детское — возможны дополнительные требования (ТР ТС 007/008). Это предположение на основе общего знания, в источниках не подтверждено — проверить у сертификационного агента.
- Наличие у фабрики CE/FCC-отчётов (тест-репортов) снижает стоимость EAC-сертификации (можно использовать протоколы испытаний) — требует проверки.
- Шторка камеры и on-device обработка — фактически стандарт категории; в РФ также важны требования 152-ФЗ, если какие-либо данные (видео/биометрия) будут уходить в облако.

### Gaps
- Не найдено ни одного китайского поставщика с готовым EAC для ТВ-боксов; стоимость и сроки EAC-сертификации не найдены.
- Не изучены требования к радиомодулям (Wi-Fi/BT) в РФ и к детским товарам применительно к игровой приставке.
