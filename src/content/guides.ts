/**
 * Uygulama içi rehberler (Aşama 2). Kısa ve maddeli; OTA ile güncellenir.
 * Hukuki kesinlik iddiası yoktur: son söz her zaman temsilci ve sigorta şirketindedir.
 */
import type { IconName } from '../components/Icon';

export type GuideAction = 'call112' | 'accident' | 'safe' | 'claim' | 'emergency' | 'providers' | 'rep';

export type Guide = {
  slug: string;
  title: string;
  summary: string;
  icon: IconName;
  sections: { title: string; items: string[] }[];
  actions: GuideAction[];
};

export const GUIDES: Guide[] = [
  {
    slug: 'kaza',
    title: 'Kazada ilk 10 dakika',
    summary: 'Güvenlik, tutanak ve fotoğraf — sırasıyla.',
    icon: 'car',
    sections: [
      { title: 'Önce güvenlik', items: ['Yaralı varsa hemen 112\'yi arayın; yaralıyı zorunlu olmadıkça yerinden oynatmayın.', 'Dörtlüleri yakın, reflektörlü yeleği giyin, üçgeni aracın 30–50 m gerisine koyun.', 'Trafik akışı tehlikeliyse araçları fotoğrafladıktan sonra yol kenarına çekin.'] },
      { title: 'Tutanak', items: ['Yalnız maddi hasar varsa ve taraflar anlaşıyorsa "Anlaşmalı Kaza Tespit Tutanağı" doldurun.', 'Yaralı varsa, karşı taraf kaçarsa, alkol şüphesi varsa ya da anlaşamazsanız 155 (polis) / 156 (jandarma) çağırın.', 'Karşı tarafın ehliyet, ruhsat ve trafik poliçesi bilgilerini alın.'] },
      { title: 'Fotoğraf ve video', items: ['Önce kaza yerini geniş açıdan çekin; kısa bir video da iyi olur.', 'Araçların genel konumu, iki aracın plakası, tüm hasarlı bölgeler.', 'Yol, tabela ve hava koşulu; varsa fren izleri.', 'İmzalı tutanağın her iki sayfası.'] },
      { title: 'Sonra', items: ['Hasar ihbarını poliçenizin sigorta şirketine yapın; Anadolu Birlik Sigorta acentenizdir, dosya açmaz. Kaza asistanı şirketinizin hattını gösterir.', 'Araç yürüyorsa en kısa sürede anlaşmalı bir serviste dosya açtırın; yürümüyorsa kaskonuzla çekici isteyin.', 'Şirketin verdiği hasar dosya numarasını not alın.'] },
    ],
    actions: ['call112', 'accident', 'emergency'],
  },
  {
    slug: 'tutanak',
    title: 'Anlaşmalı tutanak nasıl doldurulur?',
    summary: 'Tek form, iki araç: A ve B sütunları.',
    icon: 'doc',
    sections: [
      { title: 'Ne zaman?', items: ['Yalnız maddi hasarlı, iki taraflı ve tarafların olay üzerinde anlaştığı kazalarda.', 'Yaralanma, alkol şüphesi, ehliyetsiz sürücü, trafik sigortası olmayan araç, kamu aracı, kaçma ya da anlaşmazlık varsa polis ya da jandarma tutanağı gerekir.'] },
      { title: 'Doldururken', items: ['Her sürücü kendi sütununu (A ya da B) doldurur; tükenmez kalemle, okunaklı.', 'Kaza krokisini çizin: yol, şerit, araçların yönü ve çarpma noktası.', '7. bölümde hangi kural ihlali hangi araç için geçerliyse o kutuya (x) koyun.', '9. bölümde aracın darbe aldığı yeri okla gösterin.', 'İki nüshayı da iki sürücü ıslak imzalar; her taraf bir nüsha alır.', 'Uygulamadaki kaza asistanından da doldurup PDF olarak gönderebilir, yazdırıp imzalayabilirsiniz.'] },
      { title: 'Dikkat', items: ['İmzaladıktan sonra tutanakta değişiklik yapmayın.', 'Tutanağın fotoğrafını çekin; ıslak imzalı aslını saklayın.', 'Tutanağı 5 iş günü içinde sigorta şirketinize iletin.'] },
    ],
    actions: ['accident'],
  },
  {
    slug: 'hirsizlik',
    title: 'Aracınız çalınırsa',
    summary: 'Önce emniyet, sonra sigorta.',
    icon: 'shieldAlert',
    sections: [
      { title: 'Hemen', items: ['155 (polis) ya da 156 (jandarma) ile ihbarda bulunun ve tutanak / ifade tutanağı alın.', 'Aracın yedek anahtarlarını ve ruhsatını kaybetmeyin; şirket isteyebilir.'] },
      { title: 'Sigorta', items: ['Uygulamadan "Hırsızlık" türünde hasar bildirin ve tutanağın fotoğrafını ekleyin.', 'Kasko poliçenizde çalınma teminatı ve bekleme süresi şartlarını temsilcinizle konuşun.'] },
    ],
    actions: ['claim', 'rep'],
  },
  {
    slug: 'deprem',
    title: 'Deprem çantası ve deprem anı',
    summary: 'Hazırlık, sarsıntı anı ve sonrası.',
    icon: 'home',
    sections: [
      { title: 'Çantada', items: ['3 günlük su ve konserve, düdük, el feneri, yedek pil ve powerbank.', 'İlk yardım malzemesi ve düzenli kullanılan ilaçlar.', 'Kimlik ve poliçe fotokopileri (uygulamadaki poliçe PDF\'leriniz de yanınızda).'] },
      { title: 'Sarsıntı anında', items: ['Çök – kapan – tutun; pencere ve camdan uzak durun.', 'Asansör ve merdiveni kullanmayın.'] },
      { title: 'Sonra', items: ['Gaz, su ve elektriği kapatın; hasarlı binaya girmeyin.', 'DASK ve konut poliçeniz için hasarı fotoğraflayıp uygulamadan bildirin.'] },
    ],
    actions: ['safe', 'call112', 'claim'],
  },
  {
    slug: 'konut',
    title: 'Su baskını ve yangında konut',
    summary: 'Zararı büyütmeden kayıt altına alın.',
    icon: 'home',
    sections: [
      { title: 'Su baskını', items: ['Elektriği sigortadan kapatın; ana su vanasını kapatın.', 'Suyu almadan önce hasarı fotoğraflayın ve videoya çekin.', 'Kaynak komşudaysa yöneticiye ve komşuya yazılı bildirin.'] },
      { title: 'Yangın', items: ['110\'u arayın; söndürme sonrası itfaiye raporu isteyin.', 'Hasarlı eşyaları atmadan önce fotoğraflayın; eksper görmek isteyebilir.'] },
      { title: 'Bildirim', items: ['Uygulamadan "Yangın" ya da "Doğal afet / Hasar" türünde bildirin, fotoğrafları ekleyin.'] },
    ],
    actions: ['claim', 'rep'],
  },
  {
    slug: 'saglik',
    title: 'Sağlıkta provizyon ve anlaşmalı kurum',
    summary: 'TSS / ÖSS ile hastaneye gitmeden önce.',
    icon: 'hospital',
    sections: [
      { title: 'Önce', items: ['Poliçe detayındaki "Anlaşmalı Hastaneler" listesinden kurumu seçin; ağınız (network) önemlidir.', 'Randevu alırken özel sağlık sigortanızı söyleyin; hastane provizyonu sizin yerinize alır.'] },
      { title: 'Hastanede', items: ['Kimliğinizi gösterin; sigorta şirketi provizyon onayı verirse fark ödemeden ya da katılım payıyla işlem yapılır.', 'Provizyon reddedilirse işlem yaptırmadan önce temsilcinizi arayın.'] },
    ],
    actions: ['providers', 'rep'],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
