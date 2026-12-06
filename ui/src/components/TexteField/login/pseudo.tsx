import "./css/styles.css";

interface PseudoLogProps {
    value?: string;
    onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export default function Pseudo_log({ value, onChange }: PseudoLogProps) {
    return (
        <div className="form">
            {/* Utilisation d'une div simple au lieu d'un <form> imbriqué */}
            <div className="flex flex-col w-full">
                <label htmlFor="Pseudonyme" className="font-light">
                    Pseudonyme
                </label>

                <div className="input-container">
                    <input
                        id="Pseudonyme"
                        name="pseudo"
                        type="text"
                        placeholder="Entrez votre pseudos ici s’il vous plaît"
                        value={value}
                        onChange={onChange}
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
                                d="M20 20C24.6 20 28.3333 16.2666 28.3333 11.6666C28.3333 7.06665 24.6 3.33331 20 3.33331C15.4 3.33331 11.6667 7.06665 11.6667 11.6666C11.6667 16.2666 15.4 20 20 20ZM20 6.66665C22.75 6.66665 25 8.91665 25 11.6666C25 14.4166 22.75 16.6666 20 16.6666C17.25 16.6666 15 14.4166 15 11.6666C15 8.91665 17.25 6.66665 20 6.66665ZM6.66667 36.6666H33.3333C34.25 36.6666 35 35.9166 35 35V33.3333C35 26.9 29.7667 21.6666 23.3333 21.6666H16.6667C10.2333 21.6666 5 26.9 5 33.3333V35C5 35.9166 5.75 36.6666 6.66667 36.6666ZM16.6667 25H23.3333C27.9333 25 31.6667 28.7333 31.6667 33.3333H8.33333C8.33333 28.7333 12.0667 25 16.6667 25Z"
                                fill="#BFBFBF"
                            />
                        </g>
                    </svg>
                </div>
            </div>
        </div>
    );
}