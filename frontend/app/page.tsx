// ROMANOV RECORDS — main page
// Section order: Hero → Equipment → Tariffs → Gift cards → Location+Contacts
import Nav from "@/components/Nav";
import Hero from "@/components/Hero";
import Equipment from "@/components/Equipment";
import Tariffs from "@/components/Tariffs";
import GiftCards from "@/components/GiftCards";
import Location from "@/components/Location";
import PaymentReturn from "@/components/booking/PaymentReturn";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Equipment />
        <Tariffs />
        <GiftCards />
        <Location />
      </main>
      <PaymentReturn />
    </>
  );
}
