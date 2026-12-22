import { CollectionArticle } from "../components/CollectionArticle";
import "../styles/posing-guide.css";

const slug = "cach-tao-dang-ao-dai";
const coverAlt = "Gợi ý tạo dáng chụp ảnh áo dài bên khung cửa và cùng hoa lan";

function Photo({ index, alt }: { index: number; alt: string }) {
  const width = index === 1 ? 1200 : index >= 20 ? 768 : 533;
  return <img className="guide-photo" src={`/assets/blog/${slug}/photo-${index}.png`}
    width={width} height={index >= 20 ? 512 : 800} alt={alt} loading="lazy" decoding="async" />;
}

const poses = [
  ["Đứng nghiêng nhẹ", "Khi đứng nghiêng khoảng 45 độ, vai và eo sẽ trông thon hơn. Tay có thể đặt nhẹ lên vạt áo hoặc đan hờ phía trước. Gương mặt hơi nghiêng, mắt hướng xa - đây là dáng “kinh điển” giúp tôn trọn nét thanh tú.", "Đứng nghiêng bên cửa, một tay cầm hoa lan", "Áo dài xanh bạc, mắt hướng ra ngoài cửa"],
  ["Dáng bước đi uyển chuyển", "Giả vờ đang bước chậm để tà áo bay nhẹ trong gió. Cử chỉ tự nhiên này khiến bức hình sinh động, mềm mại và đầy nữ tính.", "Bước nhẹ về phía trước với túi xách nhỏ", "Xoay người để tà áo dài trắng bay nhẹ"],
  ["Tựa nhẹ vào tường hoặc cột", "Với khung cảnh cổ điển hay quán cà phê, tư thế tựa nhẹ vào tường, hai tay đan hờ phía trước sẽ mang lại cảm giác vừa dịu dàng, vừa hiện đại. Đừng nhìn thẳng máy ảnh - hãy hướng ánh nhìn sang một bên để tự nhiên hơn.", "Tựa một tay vào bàn, đầu hơi nghiêng", "Tựa vai bên gương, hai tay cầm túi ngọc trai"],
  ["Dáng ngồi nhẹ nhàng, nghiêng người", "Khi ngồi, hãy giữ lưng thẳng, hơi nghiêng người về phía máy ảnh. Tay đặt nhẹ lên đùi hoặc cầm đồ vật nhỏ. Tư thế này đặc biệt phù hợp với các bạn có gương mặt thanh mảnh.", "Ngồi nghiêng trên ghế, đặt quạt trên gối", "Ngồi bên cửa sổ, đặt hoa lan trên đùi"],
  ["Cầm hoa, nón lá hoặc quạt giấy", "Phụ kiện luôn là “bí kíp” giúp bạn đỡ gượng. Cầm bó hoa, nón lá hoặc quạt giấy giúp đôi tay có điểm tựa tự nhiên, đồng thời tôn thêm nét cổ điển cho bức ảnh áo dài.", "Cầm quạt giấy che một bên má", "Cầm cành hoa lan ngang eo"],
  ["Ngồi trên bậc thềm hoặc ghế gỗ", "Một khung cảnh thân thuộc - dáng ngồi thẳng lưng, tay đặt nhẹ lên gối, ánh mắt xa xăm. Rất thích hợp với những bức ảnh mang phong cách hoài niệm, nhẹ nhàng.", "Ngồi thẳng lưng, hai tay đặt trên đùi", "Ngồi trên ghế mây với bát hoa thủy tinh"],
  ["Tạo dáng với tà áo bay", "Giữ nhẹ một bên tà áo và xoay người chậm để vải tung lên tự nhiên. Chỉ cần một góc chụp đúng lúc là bạn đã có bức ảnh đầy sức sống và mềm mại.", "Bước qua cửa để tà áo hoa nhí bay nhẹ", "Xoay nhẹ người trong tà áo dài xanh"],
  ["Chụp ảnh áo dài ngoài trời", "Ánh sáng tự nhiên giúp tà áo thêm lung linh. Hãy chọn buổi sáng sớm hoặc chiều muộn - khi ánh sáng vàng dịu. Một cái ngoái nhìn nhẹ hay bước đi giữa hàng cây sẽ mang lại khung hình cực “thơ”.", "Đứng dưới tán cây, nhìn thẳng vào máy ảnh", "Đứng nghiêng trong sân, tay cầm quạt xếp"],
  ["Dáng tự nhiên khi cười", "Đừng cố gắng tạo dáng quá nhiều - đôi khi, nụ cười thật lòng, ánh mắt vui tươi chính là điều khiến bạn trở nên rạng rỡ nhất trong tà áo dài.", "Cúi đầu mỉm cười bên bàn hoa", "Hướng mắt sang bên và cười tự nhiên"],
  ["Chụp dáng nhóm bạn", "Nếu chụp cùng bạn bè, hãy chọn cách đứng xen kẽ hoặc tay trong tay. Mỗi người một biểu cảm tự nhiên - cùng cười, cùng trò chuyện - sẽ tạo nên khung hình sống động và gần gũi.", "Nhóm bạn mặc áo dài hoa hồng đứng sát nhau trên sân trường", "Năm người bạn mặc áo dài hồng họa tiết hoa sen cùng nắm tay bước đi"],
];

export function Component() {
  return (
    <CollectionArticle slug={slug} name="Tạo dáng chụp ảnh áo dài" category="Tư vấn thời trang"
      title="10+ Cách Tạo Dáng Chụp Ảnh Áo Dài Giúp Bạn Rạng Rỡ Trong Mọi Khung Hình"
      coverAlt={coverAlt} coverHeight={733}>
      <div className="posing-guide">
        <p>Áo dài - biểu tượng của vẻ đẹp Việt - luôn khiến người mặc trở nên dịu dàng và thanh lịch. Tuy nhiên, để có những bức ảnh áo dài thật đẹp, việc tạo dáng tự nhiên và tinh tế là yếu tố quan trọng không kém. Dưới đây là những gợi ý tạo dáng chụp ảnh áo dài đẹp giúp bạn tự tin tỏa sáng trong mọi khung hình, dù là chụp trong studio hay ngoài trời.</p>
        <h2>1. Ý nghĩa của việc mặc áo dài - Vẻ đẹp truyền thống gắn liền với người Việt</h2>
        <p>Việc mặc áo dài mang ý nghĩa tôn vinh vẻ đẹp truyền thống và bản sắc văn hóa Việt Nam. Tà áo dài không chỉ giúp người mặc trở nên duyên dáng, thanh lịch mà còn thể hiện niềm tự hào, sự trân trọng với cội nguồn dân tộc - nơi gìn giữ nét đẹp tinh tế, mềm mại và đầy tự tin của người phụ nữ Việt.</p>
        <Photo index={1} alt="Người mẫu mặc áo dài xanh nhạt ngồi tựa bên ghế mây" />
        <h2>2. Gợi ý 10+ cách tạo dáng áo dài đẹp và dễ thực hiện nhất</h2>
        {poses.map(([title, description, leftAlt, rightAlt], i) => (
          <section key={title}>
            <h3>{i + 1}. {title}</h3>
            <p>{description}</p>
            <div className="guide-pair">
              <Photo index={2 * i + 2} alt={leftAlt} />
              <Photo index={2 * i + 3} alt={rightAlt} />
            </div>
          </section>
        ))}
        <p>Hy vọng những gợi ý tạo dáng mà For Her chia sẻ sẽ giúp bạn cảm thấy tự tin và thoải mái hơn khi diện áo dài. Dù là chụp trong studio hay ngoài trời, hãy cứ thả lỏng, mỉm cười và tận hưởng khoảnh khắc của riêng mình. Chúc bạn có được những bức hình thật tự nhiên, duyên dáng và đáng nhớ cùng For Her nhé!</p>
      </div>
    </CollectionArticle>
  );
}
