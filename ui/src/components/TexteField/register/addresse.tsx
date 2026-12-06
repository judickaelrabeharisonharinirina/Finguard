import "./css/style.css";

export default function Addresse_reg() {
    return (
        <div className="form">
            <form>
                <label htmlFor="Addresse" className="font-light relative text-[#2563EB] ">
                    Adresse
                </label>

                <div className="input-container">
                    <input
                        id="Addresse"
                        type="text"
                        placeholder="Veuillez entrer votre adresse"
                    />

                    <svg
                        className="input-icon"
                        width="40"
                        height="40"
                        viewBox="0 0 40 40"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                    >
                        <g opacity="0.8">
                            <path
                                d="M20 4C14.477 4 10 8.477 10 14C10 21.5 20 36 20 36C20 36 30 21.5 30 14C30 8.477 25.523 4 20 4ZM20 18C17.791 18 16 16.209 16 14C16 11.791 17.791 10 20 10C22.209 10 24 11.791 24 14C24 16.209 22.209 18 20 18Z"
                                fill="#BFBFBF"
                            />
                        </g>
                    </svg>
                </div>
            </form>
        </div>
    );
}