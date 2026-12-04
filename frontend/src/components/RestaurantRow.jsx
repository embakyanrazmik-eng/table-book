// One table row for one restaurant. The API gives the name as {hy, ru} and no address yet.
export default function RestaurantRow({ restaurant }) {
  const name = typeof restaurant.name === "object" ? restaurant.name.hy : restaurant.name;
  const address = typeof restaurant.address === "object" ? restaurant.address?.hy : restaurant.address;
  return (
    <tr>
      <td className="name">{name}</td>
      <td className="address">{address || "—"}</td>
    </tr>
  );
}
