'use strict';
// Site translations supplement the 18 native client dictionaries.
const extra={
 en:['Feeding','Feeding stages combine level and star growth. This calculator totals feeding EXP only; it does not convert materials into EXP.','Owned','Missing','Remaining','Step','Effect details have not been established.','The two growth tracks use different requirements. Select the matching profile.'],
 ko:['먹이 주기','먹이 단계는 레벨과 성급 성장을 함께 올립니다. 이 계산기는 먹이 EXP만 합산하며 재료를 EXP로 환산하지 않습니다.','보유량','부족량','잔여량','단계','효과의 세부 수치는 아직 확인되지 않았습니다.','성장 방식마다 요구량이 다릅니다. 해당하는 성장 방식을 선택하세요.'],
 ja:['餌やり','餌やり段階ではレベルと星ランクが共に成長します。計算対象は餌やりEXPのみで、素材からEXPへの換算は行いません。','所持量','不足量','残量','段階','効果の詳細な数値はまだ確認できていません。','成長方式ごとに必要量が異なります。対応する方式を選択してください。'],
 'zh-tw':['餵食','餵食階段會同時提升等級與星級。本計算器僅累計餵食EXP，不將材料換算為EXP。','持有量','不足量','剩餘量','階段','尚未確認效果的詳細數值。','不同成長方式的需求不同，請選擇對應方式。'],
 'zh-cn':['喂食','喂食阶段会同时提升等级与星级。本计算器仅累计喂食EXP，不将材料换算为EXP。','持有量','不足量','剩余量','阶段','尚未确认效果的详细数值。','不同成长方式的需求不同，请选择对应方式。'],
 de:['Füttern','Fütterungsstufen steigern Level und Sternrang gemeinsam. Der Rechner summiert nur Fütterungs-EP und rechnet Materialien nicht in EP um.','Besitz','Fehlend','Übrig','Schritt','Die genauen Effektwerte sind noch nicht bestätigt.','Die Wachstumsarten haben unterschiedliche Anforderungen. Wähle das passende Profil.'],
 ru:['Кормление','Этапы кормления повышают уровень и звёздный ранг вместе. Калькулятор суммирует только опыт кормления, без перевода материалов в опыт.','В наличии','Не хватает','Остаток','Шаг','Точные параметры эффекта пока не установлены.','Для разных способов развития нужны разные ресурсы. Выберите подходящий профиль.'],
 ar:['الإطعام','ترفع مراحل الإطعام المستوى والنجوم معًا. تجمع الحاسبة خبرة الإطعام فقط ولا تحوّل المواد إلى خبرة.','المملوك','النقص','المتبقي','الخطوة','لم تتأكد تفاصيل قيم التأثير بعد.','تختلف المتطلبات حسب مسار النمو. اختر المسار المناسب.'],
 nl:['Voeren','Voerfasen verhogen niveau en sterrenrang samen. Deze calculator telt alleen voer-EXP op en zet materialen niet om in EXP.','In bezit','Tekort','Over','Stap','De precieze effectwaarden zijn nog niet vastgesteld.','Groeiprofielen hebben verschillende vereisten. Kies het juiste profiel.'],
 fr:['Nourrir','Les étapes de nourrissage augmentent ensemble le niveau et les étoiles. Le calculateur additionne uniquement les EXP de nourrissage, sans convertir les matériaux.','Possédé','Manquant','Restant','Étape','Les valeurs détaillées de cet effet ne sont pas encore établies.','Les parcours de croissance ont des besoins différents. Sélectionnez le bon profil.'],
 id:['Memberi makan','Tahap pemberian makan menaikkan level dan bintang bersama. Kalkulator hanya menjumlahkan EXP makanan, tanpa mengonversi material.','Dimiliki','Kekurangan','Sisa','Langkah','Nilai rinci efek belum dipastikan.','Jalur pertumbuhan memiliki kebutuhan berbeda. Pilih profil yang sesuai.'],
 it:['Nutrimento','Le fasi di nutrimento aumentano insieme livello e stelle. Il calcolatore somma solo l’EXP di nutrimento, senza convertire i materiali.','Posseduti','Mancanti','Rimanenti','Passaggio','I valori dettagliati dell’effetto non sono ancora confermati.','I percorsi di crescita richiedono risorse diverse. Scegli il profilo corretto.'],
 pl:['Karmienie','Etapy karmienia zwiększają poziom i rangę gwiazdkową jednocześnie. Kalkulator sumuje tylko PD karmienia, bez przeliczania materiałów.','Posiadane','Brakujące','Pozostałe','Krok','Szczegółowe wartości efektu nie zostały jeszcze potwierdzone.','Ścieżki rozwoju mają różne wymagania. Wybierz właściwy profil.'],
 pt:['Alimentação','As etapas de alimentação aumentam o nível e as estrelas juntos. A calculadora soma apenas a EXP de alimentação, sem converter materiais.','Possuído','Faltante','Restante','Etapa','Os valores detalhados do efeito ainda não foram confirmados.','Os percursos de crescimento têm requisitos diferentes. Selecione o perfil correto.'],
 es:['Alimentación','Las etapas de alimentación aumentan el nivel y las estrellas a la vez. La calculadora suma solo EXP de alimentación, sin convertir materiales.','En posesión','Faltante','Restante','Paso','Los valores detallados del efecto aún no están confirmados.','Las rutas de crecimiento tienen requisitos distintos. Selecciona el perfil adecuado.'],
 sv:['Matning','Matningssteg ökar nivå och stjärnrank tillsammans. Kalkylatorn summerar bara matnings-EXP och omvandlar inte material till EXP.','Äger','Saknas','Kvar','Steg','Effektens exakta värden är ännu inte fastställda.','Tillväxtprofiler har olika krav. Välj rätt profil.'],
 th:['ให้อาหาร','ขั้นการให้อาหารเพิ่มทั้งเลเวลและดาว เครื่องคำนวณนี้รวมเฉพาะ EXP การให้อาหาร โดยไม่แปลงวัสดุเป็น EXP','มีอยู่','ขาด','คงเหลือ','ขั้น','ยังไม่ยืนยันค่ารายละเอียดของเอฟเฟกต์','แต่ละแนวทางการเติบโตใช้ทรัพยากรต่างกัน โปรดเลือกให้ตรงกัน'],
 tr:['Besleme','Besleme aşamaları seviye ve yıldız derecesini birlikte artırır. Hesaplayıcı yalnızca besleme TP’sini toplar, malzemeleri TP’ye dönüştürmez.','Sahip olunan','Eksik','Kalan','Adım','Etkinin ayrıntılı değerleri henüz doğrulanmadı.','Gelişim yollarının gereksinimleri farklıdır. Uygun profili seçin.'],
 vi:['Cho ăn','Các giai đoạn cho ăn tăng cả cấp và sao. Công cụ chỉ cộng EXP cho ăn, không quy đổi nguyên liệu thành EXP.','Đang có','Còn thiếu','Còn lại','Bước','Chưa xác nhận các giá trị chi tiết của hiệu ứng.','Mỗi cách phát triển có yêu cầu khác nhau. Hãy chọn hồ sơ phù hợp.'],
 ms:['Pemberian makanan','Peringkat pemberian makanan meningkatkan tahap dan bintang bersama. Kalkulator hanya menjumlahkan EXP makanan, tanpa menukar bahan kepada EXP.','Dimiliki','Kekurangan','Baki','Langkah','Nilai terperinci kesan belum disahkan.','Laluan pertumbuhan mempunyai keperluan berbeza. Pilih profil yang sesuai.'],
 nb:['Fôring','Fôringstrinn øker nivå og stjernerang sammen. Kalkulatoren summerer bare fôrings-EXP og omregner ikke materialer til EXP.','Eier','Mangler','Til overs','Trinn','Detaljerte effektverdier er ennå ikke bekreftet.','Vekstprofilene har ulike krav. Velg riktig profil.']
};
const templates={
 ar:[
 'عند بدء القتال، يلحق ضررًا قدره {1} بـ {0} من أبطال الصف الأمامي للعدو، ويمنح أبطال الصف الأمامي للحلفاء درعًا يعادل {2} من هجومهم لمدة {3} ثوانٍ.',
 'يزيد هجوم الأبطال المشاركين بنسبة {0}.',
 'عندما تكون صحة جميع الأبطال الحلفاء أعلى من {0}%، يزيد هجومهم بنسبة {1}%؛ وإلا يزيد دفاعهم بنسبة {2}%.',
 'يزيد خصائص الحيوان الأليف بنسبة {0}.',
 'يزيد عملات الجراء المكتسبة من مهام مدينة ألعاب الجراء بنسبة {0}.',
 'يزيد حد العلاج اليومي المجاني في المستشفى بمقدار {0}.',
 'يزيد عملات الجراء المكتسبة من ألعاب مدينة ألعاب الجراء بنسبة {0}.',
 'يزيد خصائص الحيوان الأليف بنسبة {0}.',
 'عند بدء القتال، تستهدف ستيلا أقرب {0} من أبطال العدو بوابل شهب يسبب ضررًا إجماليًا يعادل {1} من هجومها. تزيد كل إصابة الضرر المتلقى لدى الأهداف بنسبة {2} لمدة {3} ثوانٍ.',
 'يزيد هجوم الأبطال المشاركين بنسبة {0}.',
 'عندما تتجاوز صحة الأبطال الحلفاء {0}، يزيد ضرر مهارات القتال بنسبة {1}.',
 'يزيد خصائص الحيوان الأليف بنسبة {0}.'],
 vi:[
 'Khi bắt đầu trận, gây {1} sát thương cho {0} anh hùng hàng trước của địch và tạo khiên bằng {2} Tấn công của từng anh hùng hàng trước đồng minh trong {3} giây.',
 'Tăng Tấn công của anh hùng ra trận thêm {0}.',
 'Khi Máu của mọi anh hùng đồng minh trên {0}%, tăng Tấn công thêm {1}%; nếu không, tăng Phòng thủ thêm {2}%.',
 'Tăng chỉ số thú cưng thêm {0}.',
 'Tăng xu cún nhận từ nhiệm vụ xứ sở đồ chơi thêm {0}.',
 'Tăng giới hạn chữa trị miễn phí hằng ngày của Bệnh viện thêm {0}.',
 'Tăng xu cún nhận từ trò chơi ở xứ sở đồ chơi thêm {0}.',
 'Tăng chỉ số thú cưng thêm {0}.',
 'Khi bắt đầu trận, Stellar gọi mưa sao băng tấn công liên tiếp {0} anh hùng địch gần nhất, gây tổng sát thương bằng {1} Tấn công của Stellar. Mỗi lần trúng tăng sát thương mục tiêu nhận thêm {2} trong {3} giây.',
 'Tăng Tấn công của anh hùng ra trận thêm {0}.',
 'Khi Máu của anh hùng đồng minh vượt {0}, tăng sát thương kỹ năng chiến đấu thêm {1}.',
 'Tăng chỉ số thú cưng thêm {0}.'],
 nb:[
 'Ved kampstart påføres {0} fiendehelter i fremste rekke {1} skade. Allierte helter i fremste rekke får et skjold lik {2} av eget angrep i {3} sekunder.',
 'Øker angrepet til utplasserte helter med {0}.',
 'Når alle allierte helter har over {0}% helse, økes angrepet deres med {1}%; ellers økes forsvaret med {2}%.',
 'Øker kjæledyrets egenskaper med {0}.',
 'Øker valpemynter fra oppgaver i lekelandet med {0}.',
 'Øker sykehusets daglige grense for gratis helbredelse med {0}.',
 'Øker valpemynter fra spill i lekelandet med {0}.',
 'Øker kjæledyrets egenskaper med {0}.',
 'Ved kampstart treffer Stellar de {0} nærmeste fiendeheltene gjentatte ganger med en meteorregn. Samlet skade tilsvarer {1} av Stellars angrep. Hvert treff øker målenes mottatte skade med {2} i {3} sekunder.',
 'Øker angrepet til utplasserte helter med {0}.',
 'Når allierte helters helse er over {0}, økes skaden fra kampferdigheter med {1}.',
 'Øker kjæledyrets egenskaper med {0}.']
};
const names={
 ar:['ضربة المخلب','العزيمة الملتهبة','القوة المنصهرة','الصحوة المشتعلة','مكافآت المهام','مخلب المساعدة','روح مرحة','حيوية القطب','نيزك القمر','بركة ضوء القمر','تحطيم النجوم','الهيئة الإلهية'],
 vi:['Cú đánh càng','Quyết tâm rực cháy','Sức mạnh nóng chảy','Thức tỉnh rực lửa','Phần thưởng nhiệm vụ','Chân giúp đỡ','Tinh thần vui vẻ','Sức sống Bắc Cực','Sao băng ánh trăng','Phước lành ánh trăng','Phá sao','Dạng thần thánh'],
 nb:['Kloslag','Brennende vilje','Smeltet kraft','Flammende oppvåkning','Oppdragsbelønninger','Hjelpende pote','Gledesspreder','Arktisk livskraft','Måneskinnsmeteor','Månelysets velsignelse','Stjernebrudd','Guddommelig form']
};
const petDescriptions={
 ar:['يضرب بمخالبه القوية ويوفر دروعًا للحلفاء.','لا يشارك بافي في القتال؛ يزيد عملات الجراء المكتسبة في مدينة الألعاب.','تستدعي ستيلا وابل شهب يضرب الأعداء مرارًا ويزيد الضرر الذي يتلقونه.'],
 vi:['Tấn công bằng càng lớn và tạo khiên cho đồng minh.','Puffy không tham chiến; tăng xu cún kiếm được trong xứ sở đồ chơi.','Stellar gọi mưa sao băng tấn công địch nhiều lần và khiến chúng nhận thêm sát thương.'],
 nb:['Slår med kraftige klør og gir allierte skjold.','Puffy deltar ikke i kamp, men øker valpemyntene fra lekelandet.','Stellar tilkaller meteorregn som treffer fiender gjentatte ganger og øker skaden de mottar.']
};
const frostTemplates={
 ar:['يشن عاصفة جليدية تلحق بالأعداء في المنطقة ضررًا يعادل {0} من متوسط هجوم أبطال الحلفاء، وتخفض سرعة هجومهم بنسبة {1} لمدة {2} ثوانٍ.','يمنح الحليف الأعلى هجومًا درعًا جليديًا يزيد الضرر الذي يسببه بنسبة {0} ويقلل الضرر الذي يتلقاه بنسبة {1} لمدة {2} ثوانٍ.','يزيد الضربة الحرجة لأبطال الصف الخلفي للحلفاء بمقدار {0}.','يخفض مقاومة الضربة الحرجة للأعداء بمقدار {0} لمدة {1} ثانية.','يكتسب زيادة دفاع كل {0} ثوانٍ، بمقدار {1} لكل تكدس وبحد أقصى {2} تكدسات طوال القتال.'],
 vi:['Tạo bão tuyết gây sát thương bằng {0} Tấn công trung bình của anh hùng đồng minh lên địch trong vùng, giảm Tốc độ tấn công của chúng {1} trong {2} giây.','Bọc giáp băng cho đồng minh có Tấn công cao nhất, tăng sát thương gây ra {0} và giảm sát thương nhận {1} trong {2} giây.','Tăng Chí mạng của anh hùng hàng sau đồng minh thêm {0}.','Giảm Kháng chí mạng của địch {0} trong {1} giây.','Mỗi {0} giây nhận một tầng Phòng thủ, mỗi tầng tăng {1}, tối đa {2} tầng. Hiệu lực kéo dài suốt trận.'],
 nb:['Utløser en isstorm som påfører fiender i området skade lik {0} av allierte helters gjennomsnittlige angrep, og reduserer angrepshastigheten deres med {1} i {2} sekunder.','Gir allierten med høyest angrep isrustning: påført skade øker med {0}, og mottatt skade reduseres med {1} i {2} sekunder.','Øker kritisk treff for allierte helter i bakerste rekke med {0}.','Reduserer fienders motstand mot kritiske treff med {0} i {1} sekunder.','Får en forsvarsstabel hvert {0}. sekund. Hver stabel gir {1} forsvar, opptil {2} stabler, gjennom hele kampen.']
};
const frostNames={ar:['عاصفة الصقيع','درع الصقيع','عين ثاقبة','كسر الصقيع','حاجز الجليد الأبدي'],vi:['Bão sương giá','Giáp băng','Mắt sắc','Phá băng','Rào chắn băng vĩnh cửu'],nb:['Froststorm','Frostrustning','Skarpt blikk','Frostbrudd','Evig frostbarriere']};
// PC translations outside Korean retain a different obsolete one-parameter
// template. This reviewed site translation follows the current two-parameter
// descriptor and Korean text, without interpreting the separate Crit benefit.
const stellarThird={
 en:'When allied Heroes’ Health exceeds {0}, increases combat skill damage by {1}.',ko:'아군 영웅의 체력이 {0} 초과 시 전투 스킬 대미지가 {1} 증가합니다.',ja:'味方英雄のHPが{0}を超えると、戦闘スキルのダメージが{1}増加します。','zh-tw':'我方英雄生命值高於{0}時，戰鬥技能傷害提升{1}。','zh-cn':'我方英雄生命值高于{0}时，战斗技能伤害提升{1}。',de:'Wenn die Gesundheit verbündeter Helden über {0} liegt, steigt ihr Kampffertigkeitsschaden um {1}.',ru:'Если здоровье союзных героев выше {0}, урон боевых навыков увеличивается на {1}.',nl:'Als de gezondheid van geallieerde helden boven {0} ligt, neemt de schade van gevechtsvaardigheden toe met {1}.',fr:'Lorsque la santé des héros alliés dépasse {0}, les dégâts des compétences de combat augmentent de {1}.',id:'Saat Kesehatan Hero sekutu di atas {0}, damage skill pertempuran meningkat {1}.',it:'Quando la Salute degli Eroi alleati supera {0}, i danni delle abilità di combattimento aumentano del {1}.',pl:'Gdy zdrowie sojuszniczych bohaterów przekracza {0}, obrażenia umiejętności bojowych wzrastają o {1}.',pt:'Quando a Vida dos Heróis aliados supera {0}, o dano de habilidades de combate aumenta em {1}.',es:'Cuando la salud de los héroes aliados supera el {0}, el daño de habilidades de combate aumenta un {1}.',sv:'När allierade hjältars hälsa överstiger {0} ökar stridsfärdighetsskadan med {1}.',th:'เมื่อพลังชีวิตของฮีโร่ฝ่ายเรามากกว่า {0} แดเมจสกิลต่อสู้เพิ่มขึ้น {1}',tr:'Müttefik Kahramanların Sağlığı {0} üzerindeyken savaş becerisi hasarı {1} artar.',ms:'Apabila Kesihatan Wira sekutu melebihi {0}, kerosakan kemahiran pertempuran meningkat sebanyak {1}.',ar:templates.ar[10],vi:templates.vi[10],nb:templates.nb[10]
};
const growthLabels={en:['Completed training steps','Target training steps','Base level EXP'],ko:['완료한 훈련 횟수','목표 훈련 횟수','기본 레벨 EXP'],ja:['完了した訓練回数','目標訓練回数','基本レベルEXP'],'zh-tw':['已完成訓練次數','目標訓練次數','基礎等級EXP'],'zh-cn':['已完成训练次数','目标训练次数','基础等级EXP'],de:['Abgeschlossene Trainingsschritte','Ziel-Trainingsschritte','Basis-Level-EP'],ru:['Завершено шагов тренировки','Цель шагов тренировки','Опыт базового уровня'],ar:['خطوات التدريب المكتملة','خطوات التدريب المستهدفة','خبرة المستوى الأساسي'],nl:['Voltooide trainingsstappen','Gewenste trainingsstappen','Basisniveau-EXP'],fr:['Étapes d’entraînement terminées','Étapes d’entraînement visées','EXP de niveau de base'],id:['Langkah latihan selesai','Target langkah latihan','EXP level dasar'],it:['Passi di addestramento completati','Passi di addestramento obiettivo','EXP livello base'],pl:['Ukończone kroki treningu','Docelowe kroki treningu','PD poziomu bazowego'],pt:['Etapas de treino concluídas','Meta de etapas de treino','EXP de nível base'],es:['Pasos de entrenamiento completados','Objetivo de pasos de entrenamiento','EXP de nivel base'],sv:['Slutförda träningssteg','Mål för träningssteg','Basnivå-EXP'],th:['จำนวนขั้นฝึกที่สำเร็จ','จำนวนขั้นฝึกเป้าหมาย','EXP เลเวลพื้นฐาน'],tr:['Tamamlanan eğitim adımları','Hedef eğitim adımları','Temel seviye TP'],vi:['Số bước huấn luyện đã hoàn thành','Số bước huấn luyện mục tiêu','EXP cấp cơ bản'],ms:['Langkah latihan selesai','Sasaran langkah latihan','EXP tahap asas'],nb:['Fullførte treningstrinn','Mål for treningstrinn','Grunnivå-EXP']};
const materials={
 ar:{201725:'دليل مهارة البطل',208308:'قسيمة التجنيد',206386:'خلايا الوحش',208012:'خردة العتاد',208332:'صندوق عتاد السبائك المخصص',201831:'مخطط دقيق',201722:'قطع عامة',208593:'ميدالية الاشتباك',209467:'بروتين حيوي'},
 vi:{201725:'Sách kỹ năng anh hùng',208308:'Phiếu tuyển quân',206386:'Tế bào Behemoth',208012:'Mảnh vụn trang bị',208332:'Rương trang bị hợp kim tùy chọn',201831:'Bản thiết kế chính xác',201722:'Linh kiện thường',208593:'Huy chương giao tranh',209467:'Protein sinh học'},
 nb:{201725:'Heltens ferdighetshåndbok',208308:'Rekrutteringskupong',206386:'Behemoth-celler',208012:'Utstyrsrester',208332:'Valgfri legeringsutstyrskiste',201831:'Presisjonstegning',201722:'Vanlige deler',208593:'Sammenstøtsmedalje',209467:'Biogent protein'}
};
module.exports={extra,templates,names,petDescriptions,frostTemplates,frostNames,stellarThird,growthLabels,materials};
