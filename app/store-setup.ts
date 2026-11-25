export const setupPaths = [
  {
    id: 'ready-template',
    image: 'setup-template',
    title: ['قالب جاهز', 'Ready template'],
    summary: ['اختار قالب وفعّل القطعة بعد الاستلام.', 'Pick a template and activate it after delivery.'],
    detail: ['فعّل قطعتك بالكود الخاص واضبط وجهتها. استخدم دليل NFC لكتابة رابط كليكو على الشريحة. الـQR المطبوع جاهز.', 'Claim the item with its private code and set its destination. Follow the NFC guide to write the CliQo link to the chip. The printed QR is ready.'],
  },
  {
    id: 'own-artwork',
    image: 'setup-own',
    title: ['تصميمك الخاص', 'Your own artwork'],
    summary: ['ابعت تصميمك ورابطك وكليكو تجهّزهم.', 'Supply your artwork and link. CliQo handles setup.'],
    detail: ['أضف الرابط وقت الطلب وارفع ملفك من صفحة المتابعة. كليكو تضبط الوجهة الأولى وتبرمج NFC قبل الشحن.', 'Enter your link when ordering and upload your artwork from the order page. CliQo sets the first destination and programs NFC before shipping.'],
  },
  {
    id: 'cliqo-design',
    image: 'setup-cliqo',
    title: ['تصميم من كليكو', 'Design by CliQo'],
    summary: ['قولنا محتاج إيه، وكليكو تصمّم وتجهّز.', 'Share your brief. CliQo designs and sets up your item.'],
    detail: ['ابعت تفاصيل التصميم والرابط مع الطلب. كليكو تعمل التصميم وتضبط الوجهة الأولى وتبرمج NFC قبل الشحن.', 'Send your design brief and link with your order. CliQo creates the artwork, sets the first destination and programs NFC before shipping.'],
  },
] as const;

export function storefrontImage(name: string) {
  return `/campaigns/storefront/${name}.webp`;
}
