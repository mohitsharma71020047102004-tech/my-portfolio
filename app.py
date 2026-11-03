def main():
	print("Simple Calculator")
	print("Enter +, -, *, or / to calculate, or type 'exit' to quit.")

	while True:
		operation = input("Operation: ").strip().lower()

		if operation == "exit":
			print("Goodbye!")
			break

		if operation not in {"+", "-", "*", "/"}:
			print("Invalid operation. Choose +, -, *, or /.")
			continue

		try:
			first_number = float(input("First number: "))
			second_number = float(input("Second number: "))
		except ValueError:
			print("Please enter valid numbers.")
			continue

		if operation == "+":
			result = first_number + second_number
		elif operation == "-":
			result = first_number - second_number
		elif operation == "*":
			result = first_number * second_number
		elif second_number == 0:
			print("Cannot divide by zero.")
			continue
		else:
			result = first_number / second_number

		print(f"Result: {result}")


if __name__ == "__main__":
	main()

