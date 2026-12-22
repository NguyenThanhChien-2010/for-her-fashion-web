import { CollectionArticle, CollectionLink } from "../components/CollectionArticle";

export function Component() {
  return (
    <CollectionArticle
      slug="diem-xuan"
      name="Diễm Xuân"
      coverAlt="Áo dài màu mận chín bên khung cửa gỗ trong bộ sưu tập Diễm Xuân"
      coverHeight={733}
      title={<>FOR HER ra mắt BST Áo dài <em>“Diễm Xuân”</em> - Dịu dàng đón Tết, rạng rỡ mùa xuân</>}
    >
      <section className="vh-chapter" id="cam-hung-diem-xuan">
        <div className="vh-copy">
          <div><span className="vh-label">01 / Cảm hứng</span><h2>Dịu dàng đón Tết</h2></div>
          <p>Xuân về luôn mang theo những cảm xúc rất riêng - là cái se lạnh buổi sớm, là hương trầm thoang thoảng trong gian nhà ngày Tết, là khoảnh khắc người ta muốn chậm lại để cảm nhận sự sum vầy và khởi đầu mới. Lấy cảm hứng từ vẻ đẹp ấy, BST <strong>Diễm Xuân</strong> được ra đời như một lời thì thầm dịu dàng của mùa xuân, gửi gắm vào từng tà áo dài tinh tế.</p>
        </div>
        <div className="vh-photos">
          <img className="vh-photo" src="/assets/blog/diem-xuan/01.png" width={1200} height={800} alt="Tà áo dài đỏ son phối quần xanh bên tường gạch" loading="lazy" decoding="async" />
        </div>
        <div className="vh-photos vh-yellow">
          <img className="vh-photo" src="/assets/blog/diem-xuan/02.png" width={533} height={800} alt="Áo dài đỏ phối túi tròn trắng" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/03.png" width={533} height={800} alt="Chi tiết hoa kết trên vai áo" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/04.png" width={533} height={800} alt="Tay áo đỏ thắt dây bên bậc đá" loading="lazy" decoding="async" />
        </div>
      </section>
      <section className="vh-chapter" id="phom-dang-diem-xuan">
        <div className="vh-copy">
          <div><span className="vh-label">02 / Phom dáng</span><h2>Nét đẹp nền nã,<br />thanh lịch</h2></div>
          <p>Diễm Xuân tôn vinh hình ảnh người phụ nữ Việt Nam với nét đẹp nền nã, thanh lịch nhưng không kém phần rạng rỡ. Vẫn là phom dáng áo dài truyền thống quen thuộc, nhưng mỗi thiết kế được làm mới bằng cách xử lý chất liệu mềm mại, bay nhẹ, giúp tà áo uyển chuyển theo từng bước chân. Đó là vẻ đẹp không phô trương, mà lắng đọng - càng ngắm càng thấy duyên.</p>
        </div>
        <div className="vh-photos vh-yellow">
          <img className="vh-photo" src="/assets/blog/diem-xuan/05.png" width={533} height={800} alt="Áo dài vàng nắng bên ngõ nhỏ" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/06.png" width={533} height={800} alt="Tà áo vàng phối quần xanh ngọc" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/07.png" width={533} height={800} alt="Áo dài vàng và quạt xếp" loading="lazy" decoding="async" />
        </div>
      </section>
      <section className="vh-chapter" id="bang-mau-diem-xuan">
        <div className="vh-copy">
          <div><span className="vh-label">03 / Bảng màu</span><h2>Sắc màu Tết cổ truyền</h2></div>
          <p>Bảng màu của BST gợi nhắc trọn vẹn không khí Tết cổ truyền: đỏ son tượng trưng cho may mắn và hỷ sự, vàng nắng ấm áp như lời chúc sung túc đầu năm, xanh ngọc và xanh pastel mang đến cảm giác an yên, nhẹ nhàng, còn hồng phấn lại gợi sự nữ tính, dịu dàng của những ngày xuân mới chớm. Mỗi gam màu không chỉ để mặc đẹp, mà còn mang ý nghĩa chúc phúc cho một năm mới tròn đầy.</p>
        </div>
        <div className="vh-photos vh-yellow">
          <img className="vh-photo" src="/assets/blog/diem-xuan/08.png" width={533} height={800} alt="Áo dài xanh ngọc họa tiết trúc" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/09.png" width={533} height={800} alt="Tà áo xanh phối quần đỏ" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/10.png" width={533} height={800} alt="Dáng áo xanh bên cổng sắt" loading="lazy" decoding="async" />
        </div>
      </section>
      <section id="chi-tiet-diem-xuan" className="vh-chapter vh-copy vh-ending">
        <img className="vh-photo min-[821px]:aspect-[2/3] min-[821px]:object-cover min-[821px]:object-[40%_center]" src="/assets/blog/diem-xuan/11.png" width={1200} height={800} alt="Áo dài xanh pastel phối quạt tròn bên cửa gỗ" loading="lazy" decoding="async" />
        <div>
          <span className="vh-label">04 / Chi tiết</span>
          <h2 className="mb-5">Sự tinh giản đầy chủ ý</h2>
          <p>Điểm nhấn của <strong>Diễm Xuân</strong> nằm ở sự tinh giản đầy chủ ý. Họa tiết được tiết chế vừa đủ, tập trung vào đường nét, chất vải và cảm xúc tổng thể, giúp người mặc dễ dàng ứng dụng trong nhiều khoảnh khắc ngày Tết: từ du xuân, chúc Tết gia đình, đến những buổi gặp gỡ đầu năm. Chính sự tinh tế ấy khiến BST trở nên gần gũi, không xa cách mà vẫn giữ được khí chất trang nhã rất riêng.</p>
        </div>
      </section>
      <section className="vh-chapter" id="loi-chuc-diem-xuan">
        <div className="vh-copy">
          <div><span className="vh-label">05 / Diễm Xuân</span><h2>Lời chúc đầu năm</h2></div>
          <p>Hơn cả một bộ sưu tập thời trang, <strong>Diễm Xuân</strong> là lời chúc đầu năm được gửi gắm qua từng tà áo - chúc cho người phụ nữ luôn dịu dàng với chính mình, chúc cho mùa xuân ghé đến thật êm đềm, và chúc cho Tết năm nay trọn vẹn trong niềm vui, sự an yên và hy vọng mới. Giữa tiết trời xuân đang gõ cửa, khoác lên mình Diễm Xuân cũng chính là khoác lên tâm hồn một mùa Tết nhẹ nhàng và đầy yêu thương.</p>
        </div>
        <div className="vh-photos">
          <img className="vh-photo" src="/assets/blog/diem-xuan/12.png" width={1200} height={800} alt="Áo dài hoa xanh nhạt trước cổng chạm đá" loading="lazy" decoding="async" />
        </div>
        <div className="vh-photos vh-yellow">
          <img className="vh-photo" src="/assets/blog/diem-xuan/13.png" width={533} height={800} alt="Áo dài hồng bên cửa gỗ" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/14.png" width={549} height={800} alt="Áo dài hồng phối quần vàng" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/diem-xuan/15.png" width={533} height={800} alt="Tà áo hồng và nhành hoa trắng" loading="lazy" decoding="async" />
        </div>
        <CollectionLink />
      </section>
    </CollectionArticle>
  );
}
