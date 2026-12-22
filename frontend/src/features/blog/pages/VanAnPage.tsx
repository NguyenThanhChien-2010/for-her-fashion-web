import { CollectionArticle, CollectionLink } from "../components/CollectionArticle";

export function Component() {
  return (
    <CollectionArticle
      slug="van-an"
      name="Vân An"
      coverAlt="Áo dài hồng đào trong bộ sưu tập Tết 2026 Vân An"
      coverWidth={1200}
      coverHeight={628}
      title={<>FOR HER ra mắt BST Áo dài <em>“Vân An”</em> - Sắc xuân dịu dàng mở đầu năm 2026</>}
    >
      <section id="sac-xuan" className="vh-chapter">
        <div className="vh-copy">
          <div><span className="vh-label">01 / Cảm hứng</span><h2>Sắc xuân dịu dàng</h2></div>
          <div>
            <p>Bước vào những ngày đầu xuân, khi không khí năm mới vẫn còn vương lại sự tinh khôi và an yên, <strong>FOR HER</strong> giới thiệu <strong>BST áo dài Vân An</strong> - bộ sưu tập ra mắt tháng 1/2026, mang theo tinh thần nhẹ nhàng, tươi sáng như lời chào đầu năm.</p>
            <p>Lấy cảm hứng từ sắc xuân dịu dàng và cảm giác khởi đầu mới, <strong>Vân An</strong> được tạo nên từ những phom dáng mềm mại, uyển chuyển, giúp tôn lên vẻ nữ tính một cách tự nhiên. Mỗi thiết kế là sự kết hợp hài hòa giữa nét truyền thống của áo dài Việt và tinh thần thanh thoát, hiện đại.</p>
          </div>
        </div>
        <div className="vh-photos vh-blue">
          <img className="vh-photo" src="/assets/blog/van-an/01.png" width={533} height={800} alt="Áo dài vàng bên hoa lan hồng" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/van-an/02.png" width={533} height={800} alt="Họa tiết hoa trên tà áo vàng" loading="lazy" decoding="async" />
        </div>
      </section>
      <section className="vh-chapter">
        <div className="vh-copy">
          <div><span className="vh-label">02 / Sắc màu</span><h2>Khi sắc xuân chạm khẽ trên tà áo dài</h2></div>
          <div>
            <p>Gam màu tươi sáng như nắng sớm đầu mùa xuân, cùng họa tiết tinh tế được tiết chế vừa đủ, mang lại cảm giác an yên và nhẹ nhàng. <strong>Vân An</strong> không hướng đến sự nổi bật phô trương, mà chọn cách tôn vinh vẻ đẹp nền nã, trong trẻo - đúng với tinh thần của những ngày đầu năm.</p>
            <p>Chất liệu mềm nhẹ giúp tà áo rơi tự nhiên, tạo nên sự thoải mái khi mặc, phù hợp cho nhiều dịp: du xuân, gặp gỡ gia đình hay những khoảnh khắc trang trọng đầu năm mới.</p>
          </div>
        </div>
        <div className="vh-photos vh-blue">
          <img className="vh-photo" src="/assets/blog/van-an/03.png" width={533} height={800} alt="Chi tiết thêu trên vai áo xanh lục" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/van-an/04.png" width={533} height={800} alt="Áo dài xanh lục phối quần vàng" loading="lazy" decoding="async" />
        </div>
      </section>
      <section className="vh-chapter" id="loi-chuc">
        <div className="vh-copy">
          <div><span className="vh-label">03 / Lời chúc</span><h2>Vân An - khởi đầu mới trong sự an yên</h2></div>
          <div>
            <p>Không chỉ là một bộ sưu tập thời trang, <strong>Vân An</strong> còn là lời chúc đầu xuân mà FOR HER gửi đến người phụ nữ Việt: một năm mới nhẹ nhàng, an nhiên và tràn đầy cảm hứng.</p>
            <p>Mỗi thiết kế trong BST như một làn gió xuân khe khẽ, mang theo sự dịu dàng và tinh tế, để người mặc cảm nhận được vẻ đẹp rất riêng - mềm mại, thanh thoát và bền vững theo thời gian.</p>
          </div>
        </div>
        <div className="vh-photos vh-blue">
          <img className="vh-photo" src="/assets/blog/van-an/05.png" width={533} height={800} alt="Áo dài xanh lam phối quần đỏ" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/van-an/06.png" width={533} height={800} alt="Họa tiết thêu trên nền áo xanh lam" loading="lazy" decoding="async" />
        </div>
      </section>
      <section className="vh-chapter vh-staggered-right" id="bst-van-an">
        <div className="vh-copy">
          <div><span className="vh-label">04 / Vân An</span><h2>BST Vân An - áo&nbsp;dài của mùa xuân và những khởi đầu</h2></div>
          <p>Ra mắt vào tháng 1/2026, <strong>BST áo dài Vân An</strong> là lựa chọn dành cho những ai yêu vẻ đẹp truyền thống được thể hiện bằng ngôn ngữ tối giản, tinh tế. Một tà áo dài nhẹ nhàng, một sắc xuân an yên - đủ để bắt đầu năm mới theo cách thật dịu dàng.</p>
        </div>
        <div className="vh-photos vh-blue">
          <img className="vh-photo" src="/assets/blog/van-an/07.png" width={533} height={800} alt="Áo dài đỏ phối túi tròn màu kem" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/van-an/08.png" width={533} height={800} alt="Tà áo đỏ bên khung cửa đón nắng" loading="lazy" decoding="async" />
        </div>
        <CollectionLink />
      </section>
    </CollectionArticle>
  );
}
