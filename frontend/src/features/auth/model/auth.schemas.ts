import { z } from "zod";

const strongPassword = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.])[A-Za-z\d@$!%*?&.]{8,128}$/;

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Vui lòng nhập email.").email("Email không đúng định dạng."),
  password: z.string().min(1, "Vui lòng nhập mật khẩu."),
  rememberMe: z.boolean(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, "Vui lòng nhập email.").email("Email không đúng định dạng."),
});

export const resetPasswordSchema = z.object({
  password: z.string().regex(strongPassword, "Mật khẩu cần 8–128 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt (@ $ ! % * ? & .)."),
  passwordConfirmation: z.string(),
}).refine(values => values.password === values.passwordConfirmation, {
  path: ["passwordConfirmation"],
  message: "Mật khẩu xác nhận không khớp.",
});

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(1, "Vui lòng nhập họ và tên.").max(100),
    email: z.string().trim().email("Email không đúng định dạng.").max(254),
    phone: z.string().trim().regex(/^\+?\d{9,15}$/, "Số điện thoại không đúng định dạng."),
    dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Vui lòng chọn ngày sinh."),
    password: z.string().regex(
      strongPassword,
      "Mật khẩu cần ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.",
    ),
    passwordConfirmation: z.string(),
    acceptTerms: z.boolean().refine((accepted) => accepted, {
      message: "Bạn cần đồng ý với điều khoản và chính sách bảo mật.",
    }),
  })
  .refine((values) => values.password === values.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "Mật khẩu xác nhận không khớp.",
  });

export type LoginFormValues = z.infer<typeof loginSchema>;
export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;
export type RegisterFormValues = z.infer<typeof registerSchema>;
