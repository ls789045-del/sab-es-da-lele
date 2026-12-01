async function saveProduct(e) {
  e.preventDefault();
  const f = new FormData(e.target);
  const id = f.get("id");
  const payload = {
    name: f.get("name").trim(),
    description: f.get("description").trim(),
    price: parseFloat(f.get("price")),
    image_url: f.get("image_url").trim(),
  };

  if (!payload.name || isNaN(payload.price) || payload.price < 0) {
    return toast("Preencha nome e preço válidos.", true);
  }

  try {
    const file = f.get("image_file");
    if (file && file.size > 0) payload.image_url = await uploadImage(file);

    if (id) await updateProduct(id, payload);
    else await createProduct(payload);

    closeEl("productModal");
    toast(id ? "Produto atualizado ✅" : "Produto criado ✅");
    await fetchProducts();
  } catch (err) {
    toast("Erro ao salvar: " + err.message, true);
  }
}
