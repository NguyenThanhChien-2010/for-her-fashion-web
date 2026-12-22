import { CollectionArticle, CollectionLink } from "../components/CollectionArticle";

const photos = {
  yellowFront: ["01", 600, 800, "Áo dài vàng nhạt phối túi hoa trắng"],
  yellowDetail: ["02", 600, 800, "Họa tiết hoa trên nền áo vàng"],
  yellowSide: ["03", 300, 400, "Dáng tà áo vàng bên khung cửa"],
  redPortrait: ["04", 300, 400, "Áo dài đỏ điểm hoa xanh nơi cổ áo"],
  redWide: ["05", 533, 400, "Tà áo đỏ dưới bóng cây bên hàng cột trắng"],
  blueSeated: ["06", 600, 800, "Áo dài xanh mây phối nón lá"],
  blueDetail: ["07", 600, 800, "Đường thêu vàng trên vai áo xanh mây"],
} as const;

function Photo({ name }: Readonly<{ name: keyof typeof photos }>) {
  const [file, width, height, alt] = photos[name];
  return (
    <img
      className="vh-photo"
      src={`/assets/blog/van-ha/${file}.png`}
      width={width}
      height={height}
      alt={alt}
      loading="lazy"
      decoding="async"
    />
  );
}

export function Component() {
  return (
    <CollectionArticle
      slug="van-ha"
      name="Vân Hạ"
      coverAlt="Áo dài vàng thêu hoa trong bộ sưu tập Vân Hạ"
      title={<>FOR HER mang sắc mây trời vào BST Áo dài <em>“Vân Hạ”</em> - Bay bổng như mây, mềm thơ như gió</>}
    >
      <section id="vang-nang" className="vh-chapter">
        <div className="vh-copy">
          <div><span className="vh-label">01 / Vàng nắng</span><h2>Khi tà áo không chỉ là trang phục</h2></div>
          <p>Có những thiết kế sinh ra không chỉ để mặc, mà còn để kể một câu chuyện. BST áo dài <strong>Vân Hạ</strong> được tạo nên từ cảm hứng về những tầng mây mềm trôi giữa bầu trời ngày hạ - nhẹ nhàng, tự do nhưng vẫn mang nét đẹp rất đỗi thanh tao. Mỗi tà áo là sự hòa quyện giữa nét truyền thống Việt Nam và hơi thở hiện đại, dành cho những cô gái yêu vẻ đẹp nữ tính nhưng vẫn muốn giữ cho mình một dấu ấn riêng.</p>
        </div>
        <div className="vh-photos vh-yellow">
          <Photo name="yellowFront" /><Photo name="yellowDetail" /><Photo name="yellowSide" />
        </div>
      </section>

      <section id="do-tham" className="vh-chapter">
        <div className="vh-copy">
          <div><span className="vh-label">02 / Đỏ thắm</span><h2>Bảng màu của mây trời và ký ức</h2></div>
          <p>Lấy cảm hứng từ màu sắc của bầu trời, BST sử dụng những gam màu trong trẻo như trắng ngọc, xanh mây, hồng phấn hay vàng nhạt. Mỗi màu sắc đều mang theo một cảm xúc riêng - dịu dàng, thơ mộng nhưng vẫn đủ nổi bật để khiến người đối diện phải lưu tâm. Đây không chỉ là những gam màu dành cho mùa xuân, mà còn là màu của ký ức, của những rung động đầu tiên và những khoảnh khắc đẹp nhất của tuổi trẻ.</p>
        </div>
        <div className="vh-photos vh-red">
          <Photo name="redPortrait" /><Photo name="redWide" />
        </div>
      </section>

      <section id="xanh-may" className="vh-chapter">
        <div className="vh-copy">
          <div><span className="vh-label">03 / Xanh mây</span><h2>Vân Hạ - Mặc một áng&nbsp;mây, giữ trọn nét thơ</h2></div>
          <p>Không chỉ là một bộ sưu tập thời trang, Vân Hạ còn là lời gửi gắm về vẻ đẹp dịu dàng của người phụ nữ Việt. Một vẻ đẹp mềm như mây, nhẹ như gió nhưng vẫn đủ để lưu lại trong lòng người khác những cảm xúc rất lâu. Giữa những xu hướng thay đổi không ngừng, Vân Hạ chọn giữ cho mình nét thơ riêng - thanh tao, tinh tế và đầy cảm xúc.</p>
        </div>
        <div className="vh-photos vh-blue">
          <Photo name="blueSeated" /><Photo name="blueDetail" />
        </div>
      </section>

      <section className="vh-chapter vh-copy vh-ending">
        <div>
          <span className="vh-label">04 / Chất liệu</span>
          <h2>Chất liệu mềm mại - Tôn dáng nhẹ nhàng</h2>
          <CollectionLink />
        </div>
        <p>BST Vân Hạ ưu tiên những chất liệu có độ rũ tự nhiên, nhẹ và bay để tạo cảm giác thanh thoát trong từng chuyển động. Từng đường cắt may được chăm chút kỹ lưỡng nhằm giữ được form áo truyền thống nhưng vẫn mang tính ứng dụng hiện đại. Không chỉ giúp người mặc cảm thấy thoải mái, Vân Hạ còn tôn lên vẻ đẹp thanh lịch và nữ tính theo cách rất riêng.</p>
      </section>
    </CollectionArticle>
  );
}
