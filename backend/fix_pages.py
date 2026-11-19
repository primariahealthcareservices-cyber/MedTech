import os

pages = {
    "auth/Login": "Login Page (Replace with real code)",
    "dashboard/Dashboard": "Dashboard Page",
    "products/Products": "Products Page",
    "inventory/Inventory": "Inventory Page",
    "manufacturers/Manufacturers": "Manufacturers Page",
    "distributors/Distributors": "Distributors Page",
    "customers/Customers": "Customers Page",
    "purchases/Purchases": "Purchases Page",
    "sales/Sales": "Sales Page",
    "invoices/Invoices": "Invoices Page",
    "ledgers/Ledgers": "Ledgers Page",
    "reports/Reports": "Reports Page",
    "users/Users": "Users Page"
}

for path, text in pages.items():
    # Create the folder if it doesn't exist
    folder = os.path.dirname(f"src/pages/{path}")
    os.makedirs(folder, exist_ok=True)
    
    # Create the file
    filepath = f"src/pages/{path}.jsx"
    if not os.path.exists(filepath):
        with open(filepath, "w", encoding="utf-8") as f:
            name = path.split("/")[-1]
            f.write(f"export default function {name}() {{\n  return <h1>{text}</h1>;\n}}\n")
            print(f"✅ Created: {filepath}")
    else:
        print(f"⏩ Already exists: {filepath}")

print("\n🎉 All pages created! Restart Vite now.")