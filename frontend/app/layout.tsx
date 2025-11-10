import "./globals.css";

export const metadata = {
  title: "SecureStake - Confidential Staking Platform",
  description: "Secure and confidential staking powered by FHEVM technology",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gradient-to-br from-background via-background to-background-light">
        {children}
      </body>
    </html>
  );
}


