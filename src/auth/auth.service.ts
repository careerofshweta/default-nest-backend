import { Injectable, BadRequestException, UnauthorizedException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import * as bcrypt from 'bcryptjs';
import * as nodemailer from 'nodemailer';
import { JwtService } from '@nestjs/jwt';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';
import { User } from 'src/users/schemas/user.schema';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import * as crypto from 'crypto';


@Injectable()
export class AuthService {
  private transporter: nodemailer.Transporter;
  constructor(
    @InjectModel(User.name) private userModel: Model<User>,
    private jwtService: JwtService,
  ) {
    this.transporter = nodemailer.createTransport({
      service: 'gmail', // or 'outlook', 'yahoo', etc.
      auth: {
        user: process.env.EMAIL_USER, // your email address
        pass: process.env.MAIL_PASS, // your app password
      },
    });
  }
// ==================== SIGNUP ====================
  async signup(signupDto: SignupDto) {
    const { name, email, password } = signupDto;

    const existingUser = await this.userModel.findOne({ email });
    if (existingUser) {
      throw new BadRequestException('This email is already registered.');
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await this.userModel.create({
      name,
      email,
      password: hashedPassword,
    });

    return { message: '✅ Registration successful', user };

  } catch (error) {
    throw new InternalServerErrorException('Failed to register user. Please try again later.');
  }


  // ==================== LOGIN ====================

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;
    const user = await this.userModel.findOne({ email });

    if (!user) throw new UnauthorizedException('Invalid email or password.');

    const isPasswordMatch = await bcrypt.compare(password, user.password);
    if (!isPasswordMatch) throw new UnauthorizedException('Invalid email or password.');

    const token = this.jwtService.sign({ id: user._id, email: user.email, role: user.role });

    return { message: 'Login successful', token };
  }

  // ==================== FORGOT PASSWORD ====================
  async forgetPassword(dto: ForgotPasswordDto) {
    const user = await this.userModel.findOne({ email: dto.email });
    if (!user)
      throw new NotFoundException('We could not find an account with that email address.');

    const token = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    user.resetPasswordToken = token;
    user.resetPasswordExpires = expires;
    await user.save();

    const resetLink = `http://localhost:3001/reset-password?token=${token}&email=${user.email}`;

    await this.transporter.sendMail({
      to: user.email,
      subject: 'Password Reset Request',
      html: `
          <h2>Password Reset Request</h2>
          <p>Hello ${user.name || 'User'},</p>
          <p>Click the link below to reset your password (valid for 1 hour):</p>
          <a href="${resetLink}">Reset Password</a>
          <p>If you didn’t request this, please ignore this email.</p>
        `,
    });

    return { message: 'Password reset link sent to email' };
  }

  // ==================== RESET PASSWORD ====================
  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.userModel.findOne({
      resetPasswordToken: dto.token,
      resetPasswordExpires: { $gt: new Date() },
    });
    if (!user)
      throw new BadRequestException(
        'Your password reset link is invalid or has expired.',
      );

    const hashedPassword = await bcrypt.hash(dto.newPassword, 10);
    user.password = hashedPassword;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    return { message: '✅ Your password has been reset successfully.' };
  }
}
