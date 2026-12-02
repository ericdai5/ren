import { Character } from "@/components/character";
import { GrassText } from "@/components/grass-text";

export default function Home() {
  return (
    <main className="flex min-h-screen items-center justify-center overflow-hidden p-20 select-none">
      <div className="flex w-full flex-col space-y-16 md:w-1/2 lg:w-[40%]">
        <div className="flex justify-center w-full">
          <Character />
        </div>

        <div className="text-4xl font-light text-center leading-tight">
          <GrassText text="Ren is a design studio making delightful interfaces." />
        </div>
      </div>
    </main>
  );
}
