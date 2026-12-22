import { CollectionArticle, CollectionLink } from "../components/CollectionArticle";

export function Component() {
  return (
    <CollectionArticle
      slug="nang-tho"
      name="Nàng Thơ"
      coverAlt="Áo dài hồng phấn bên thềm nắng trong bộ sưu tập Nàng Thơ"
      title={<>FOR HER ra mắt BST Áo dài <em>“Nàng Thơ”</em> - Dịu dàng nét xuân, chạm vào miền thơ mộng</>}
    >
      <section className="vh-chapter" id="cam-hung-nang-tho">
        <div className="vh-copy">
          <div>
            <span className="vh-label">01 / Cảm hứng</span>
            <h2>Nàng thơ của những ngày dịu dàng nhất</h2>
          </div>
          <div>
            <p>Có những vẻ đẹp không cần quá nổi bật vẫn khiến người khác phải nhớ mãi. Đó là vẻ đẹp của sự nhẹ nhàng, tinh tế và đầy cảm xúc - cũng chính là nguồn cảm hứng để FOR HER cho ra mắt bộ sưu tập áo dài mới mang tên <strong>“Nàng Thơ”</strong>.</p>
            <p>BST được lấy cảm hứng từ hình ảnh người con gái Việt trong những ngày xuân thanh khiết: dịu dàng, sâu lắng nhưng vẫn mang trong mình nét cuốn hút rất riêng. Mỗi thiết kế như một lát cắt cảm xúc, tái hiện vẻ đẹp mềm mại của người phụ nữ qua từng tà áo bay nhẹ trong nắng.</p>
          </div>
        </div>
        <div className="vh-photos vh-yellow">
          <img className="vh-photo" src="/assets/blog/nang-tho/ad05243-front.png" width={768} height={1152} alt="Áo dài hồng phối túi hoa trắng" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/nang-tho/ad05243-detail.png" width={768} height={1152} alt="Chi tiết hoa kết ở cổ áo dài hồng" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/nang-tho/03.png" width={533} height={800} alt="Tà áo hồng bên bậc thềm đá" loading="lazy" decoding="async" />
        </div>
      </section>

      <section className="vh-chapter vh-staggered-right" id="chat-lieu-nang-tho">
        <div className="vh-copy">
          <div>
            <span className="vh-label">02 / Chất liệu</span>
            <h2>Chất liệu mềm mại và gam màu đầy cảm xúc</h2>
          </div>
          <div>
            <p>“Nàng Thơ” ưu tiên những gam màu thanh tao như hồng phấn hay xanh pastel - những sắc màu mang cảm giác nhẹ nhàng và an yên. Kết hợp cùng chất liệu cao cấp, mềm mại của từng thiết kế tạo nên sự thướt tha trong từng chuyển động.</p>
            <p>Không quá cầu kỳ trong phom dáng, bộ sưu tập tập trung vào những đường cắt may tinh giản nhưng tôn dáng, giúp người mặc cảm thấy nữ tính và thanh lịch trong mọi khoảnh khắc. Điểm nhấn nằm ở các chi tiết thêu hoa tinh tế, đính kết nhẹ nhàng như những nét chấm phá đầy chất thơ.</p>
          </div>
        </div>
        <div className="vh-photos vh-blue">
          <img className="vh-photo" src="/assets/blog/nang-tho/04.png" width={533} height={800} alt="Họa tiết hoa trên áo dài hồng phấn" loading="lazy" decoding="async" />
          <img className="vh-photo" src="/assets/blog/nang-tho/05.png" width={533} height={800} alt="Tà áo dài hoa hồng trải trên bậc thềm" loading="lazy" decoding="async" />
        </div>
      </section>

      <section className="vh-chapter">
        <div className="vh-copy">
          <div>
            <span className="vh-label">03 / Phong cách</span>
            <h2>Khi áo dài không chỉ là trang phục</h2>
          </div>
          <div>
            <p>Với FOR HER, áo dài không đơn thuần là một thiết kế thời trang, mà còn là cách để người phụ nữ thể hiện cảm xúc và vẻ đẹp riêng của mình. “Nàng Thơ” được tạo nên dành cho những cô gái yêu sự tinh tế, yêu vẻ đẹp truyền thống nhưng vẫn mong muốn mang hơi thở hiện đại trong phong cách.</p>
            <p>Dù là trong những ngày đầu năm, các buổi gặp gỡ đặc biệt hay đơn giản chỉ là khoảnh khắc muốn lưu giữ nét đẹp của tuổi trẻ, một tà áo dài phù hợp luôn có thể khiến cảm xúc trở nên dịu dàng hơn.</p>
          </div>
        </div>
      </section>

      <section className="vh-chapter vh-copy vh-ending">
        <div>
          <span className="vh-label">04 / Nàng Thơ</span>
          <h2>Nàng Thơ - vẻ đẹp của sự an yên</h2>
          <CollectionLink />
        </div>
        <div>
          <p>Giữa nhịp sống hiện đại đầy vội vã, “Nàng Thơ” giống như một khoảng lặng nhẹ nhàng để người phụ nữ được sống chậm hơn, mềm mại hơn và yêu chính mình nhiều hơn. Bộ sưu tập không chạy theo sự phô trương, mà chọn cách chạm đến cảm xúc bằng nét đẹp tinh giản và đầy tinh tế.</p>
          <p>BST Áo dài “Nàng Thơ” hiện đã có mặt tại FOR HER với nhiều thiết kế độc quyền dành riêng cho mùa mới.</p>
        </div>
      </section>
    </CollectionArticle>
  );
}
