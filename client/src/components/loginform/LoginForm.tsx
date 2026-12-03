import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import google from "../../assets/google.svg";
import "./LoginForm.css";

export const iframeHeight = "600px";

export const containerClassName =
  "w-full h-screen flex items-center justify-center px-4";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const handleRedirect = () => {
    window.location.href = `/auth/google`;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    try {
      const response = await fetch(`/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });

      const data = await response.json();

      if (data.success) {
        console.log(data.user);
        window.location.href = "/";
      } else {
        setError("Login failed. Please try again.");
      }
    } catch (err) {
      setError("An error occurred. Please try again.");
      console.error(err);
    }
  };

  return (
    <div className="login-container">
      <Card className="mx-auto max-w-lg">
        <CardHeader>
          <h1 className="[font-family:var(--font-display)] text-4xl font-semibold">Sign in</h1>
          <CardDescription className="text-base">
            Enter your account details below to sign in.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-6" onSubmit={handleSubmit}>
            <div className="grid gap-3">
              <Label htmlFor="username" className="text-lg">
                Username
              </Label>
              <Input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                className="h-12 text-lg"
              />
            </div>
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor="password" className="text-lg">
                  Password
                </Label>
                <a href="#" className="inline-block text-sm underline">
                  Forgot your password?
                </a>
              </div>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="h-12 text-lg"
              />
            </div>
            {error && <p className="text-red-500 text-sm">{error}</p>}
            <div className="grid gap-2">
              <Button type="submit" className="w-full h-12">
                Sign in
              </Button>
              <Button
                variant="outline"
                type="button"
                className="w-full h-12 gap-2"
                onClick={handleRedirect}
              >
                <img
                  src={google}
                  alt=""
                  width={22}
                />
                Sign in with Google
              </Button>
            </div>
          </form>
          <div className="mt-6 text-center text-base">
            Don't have an account?{" "}
            <a href="/signup" className="underline">
              Sign up
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
